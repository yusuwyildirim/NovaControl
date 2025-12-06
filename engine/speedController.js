/**
 * NovaControl - Speed Controller
 * 
 * Video oynatma hızını kontrol eder (0.1x - 10x).
 * Site-bazlı hız sınırlarını bypass eder.
 * MutationObserver ile playbackRate değişikliklerini geri alır.
 * 
 * @module speedController
 */

console.log('[NovaControl SpeedController] Modül yüklendi');

/**
 * Hız sınırları
 */
const SPEED_LIMITS = {
  MIN: 0.1,
  MAX: 10.0,
  DEFAULT: 1.0
};

/**
 * Hızlı preset değerleri
 */
const SPEED_PRESETS = [0.1, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0, 4.0, 5.0, 8.0, 10.0];

/**
 * Video başına playbackRate observer'ları
 */
const playbackRateObservers = new WeakMap();

/**
 * Video başına hedef hız değerleri
 */
const targetSpeeds = new WeakMap();

/**
 * Video oynatma hızını ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} speed - Hız değeri (0.1 - 10.0)
 * @returns {boolean} Başarılı olup olmadığı
 */
function setPlaybackSpeed(video, speed) {
  if (!video || !(video instanceof HTMLVideoElement)) {
    console.error('[NovaControl] Geçersiz video elementi');
    return false;
  }
  
  // Hız sınırlarını kontrol et
  const clampedSpeed = Math.max(SPEED_LIMITS.MIN, Math.min(SPEED_LIMITS.MAX, speed));
  
  if (clampedSpeed !== speed) {
    console.warn(`[NovaControl] Hız ${speed} → ${clampedSpeed} olarak ayarlandı (limit: ${SPEED_LIMITS.MIN}-${SPEED_LIMITS.MAX})`);
  }
  
  try {
    // Hedef hızı kaydet
    targetSpeeds.set(video, clampedSpeed);
    
    // playbackRate'i ayarla
    video.playbackRate = clampedSpeed;
    
    // MutationObserver başlat (site override'ı önlemek için)
    startPlaybackRateMonitoring(video);
    
    console.log(`[NovaControl] Video hızı ${clampedSpeed}x olarak ayarlandı`);
    
    // Event dispatch et
    dispatchSpeedChangeEvent(video, clampedSpeed);
    
    return true;
  } catch (error) {
    console.error('[NovaControl] Hız ayarlama hatası:', error);
    return false;
  }
}

/**
 * Video oynatma hızını artırır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} increment - Artış miktarı (varsayılan: 0.25)
 * @returns {number} Yeni hız değeri
 */
function increaseSpeed(video, increment = 0.25) {
  const currentSpeed = targetSpeeds.get(video) || video.playbackRate;
  const newSpeed = Math.min(currentSpeed + increment, SPEED_LIMITS.MAX);
  
  setPlaybackSpeed(video, newSpeed);
  return newSpeed;
}

/**
 * Video oynatma hızını azaltır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} decrement - Azalış miktarı (varsayılan: 0.25)
 * @returns {number} Yeni hız değeri
 */
function decreaseSpeed(video, decrement = 0.25) {
  const currentSpeed = targetSpeeds.get(video) || video.playbackRate;
  const newSpeed = Math.max(currentSpeed - decrement, SPEED_LIMITS.MIN);
  
  setPlaybackSpeed(video, newSpeed);
  return newSpeed;
}

/**
 * Video hızını varsayılan değere (1.0x) sıfırlar
 * @param {HTMLVideoElement} video - Video elementi
 */
function resetSpeed(video) {
  setPlaybackSpeed(video, SPEED_LIMITS.DEFAULT);
}

/**
 * Mevcut video hızını döndürür
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {number} Hız değeri
 */
function getCurrentSpeed(video) {
  return targetSpeeds.get(video) || video.playbackRate;
}

/**
 * playbackRate değişikliklerini izler ve hedef değere geri döndürür
 * Bu sayede sitelerin native player kontrollerini bypass ederiz
 * @param {HTMLVideoElement} video - Video elementi
 */
function startPlaybackRateMonitoring(video) {
  // Zaten izleniyor mu kontrol et
  if (playbackRateObservers.has(video)) {
    return;
  }
  
  const targetSpeed = targetSpeeds.get(video) || SPEED_LIMITS.DEFAULT;
  
  // Attribute observer
  const observer = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'playbackrate') {
        // Site playbackRate'i değiştirmeye çalıştı
        if (video.playbackRate !== targetSpeed) {
          console.log(`[NovaControl] Site hızı ${video.playbackRate}x yapmaya çalıştı, ${targetSpeed}x geri yükleniyor`);
          video.playbackRate = targetSpeed;
        }
      }
    });
  });
  
  observer.observe(video, {
    attributes: true,
    attributeFilter: ['playbackrate']
  });
  
  // Periyodik kontrol (bazı siteler programatik değiştirir)
  const intervalId = setInterval(() => {
    const currentTargetSpeed = targetSpeeds.get(video);
    
    // Video hala DOM'da mı?
    if (!document.contains(video)) {
      stopPlaybackRateMonitoring(video);
      return;
    }
    
    // playbackRate değiştirilmiş mi?
    if (currentTargetSpeed && video.playbackRate !== currentTargetSpeed) {
      console.log(`[NovaControl] playbackRate override tespit edildi: ${video.playbackRate}x → ${currentTargetSpeed}x`);
      video.playbackRate = currentTargetSpeed;
    }
  }, 500); // Her 500ms'de kontrol et
  
  // Observer ve interval ID'sini kaydet
  playbackRateObservers.set(video, { observer, intervalId });
  
  console.log('[NovaControl] playbackRate monitoring başlatıldı');
}

/**
 * playbackRate monitoring'i durdurur
 * @param {HTMLVideoElement} video - Video elementi
 */
function stopPlaybackRateMonitoring(video) {
  const monitoring = playbackRateObservers.get(video);
  
  if (monitoring) {
    monitoring.observer.disconnect();
    clearInterval(monitoring.intervalId);
    playbackRateObservers.delete(video);
    
    console.log('[NovaControl] playbackRate monitoring durduruldu');
  }
}

/**
 * Hız değişikliği event'i dispatch eder
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} speed - Yeni hız değeri
 */
function dispatchSpeedChangeEvent(video, speed) {
  const event = new CustomEvent('novacontrol:speedChanged', {
    detail: { video, speed }
  });
  document.dispatchEvent(event);
}

/**
 * En yakın preset hızı bulur
 * @param {number} speed - Mevcut hız
 * @param {string} direction - 'up' veya 'down'
 * @returns {number} Preset hız değeri
 */
function findNearestPreset(speed, direction = 'up') {
  if (direction === 'up') {
    return SPEED_PRESETS.find(preset => preset > speed) || SPEED_LIMITS.MAX;
  } else {
    return [...SPEED_PRESETS].reverse().find(preset => preset < speed) || SPEED_LIMITS.MIN;
  }
}

/**
 * Bir sonraki preset hıza geçer
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {number} Yeni hız değeri
 */
function nextPresetSpeed(video) {
  const currentSpeed = getCurrentSpeed(video);
  const nextSpeed = findNearestPreset(currentSpeed, 'up');
  setPlaybackSpeed(video, nextSpeed);
  return nextSpeed;
}

/**
 * Bir önceki preset hıza geçer
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {number} Yeni hız değeri
 */
function previousPresetSpeed(video) {
  const currentSpeed = getCurrentSpeed(video);
  const prevSpeed = findNearestPreset(currentSpeed, 'down');
  setPlaybackSpeed(video, prevSpeed);
  return prevSpeed;
}

/**
 * Tüm preset değerlerini döndürür
 * @returns {Array<number>} Preset hızlar
 */
function getSpeedPresets() {
  return [...SPEED_PRESETS];
}

/**
 * Video için monitoring'i temizler
 * @param {HTMLVideoElement} video - Video elementi
 */
function cleanup(video) {
  stopPlaybackRateMonitoring(video);
  targetSpeeds.delete(video);
}

// Global namespace export (Chrome Extension compat)
window.NovaControl_SpeedController = {
  setPlaybackSpeed,
  increaseSpeed,
  decreaseSpeed,
  resetSpeed,
  getCurrentSpeed,
  nextPresetSpeed,
  previousPresetSpeed,
  getSpeedPresets,
  cleanup,
  SPEED_LIMITS,
  SPEED_PRESETS
};
