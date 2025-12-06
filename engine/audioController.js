/**
 * NovaControl - Audio Controller
 * 
 * Web Audio API kullanarak video sesini kontrol eder.
 * Volume boost (100% - 1000%), Bass/Treble EQ, Dynamics Compression.
 * 
 * Pipeline: MediaElementSource → GainNode → BiquadFilter → DynamicsCompressor → Destination
 * 
 * @module audioController
 */

console.log('[NovaControl AudioController] Modül yüklendi');

/**
 * Ses seviyesi sınırları
 */
const VOLUME_LIMITS = {
  MIN: 0.0,    // %0 (sessiz)
  MAX: 10.0,   // %1000 (10x boost)
  DEFAULT: 1.0 // %100 (normal)
};

/**
 * Video başına AudioContext ve node'ları saklar
 */
const audioContextMap = new WeakMap();

/**
 * Global AudioContext (Chrome autoplay policy için)
 * İlk kullanıcı etkileşiminde oluşturulur
 */
let globalAudioContext = null;

/**
 * AudioContext oluşturur veya mevcut olanı döndürür
 * @returns {AudioContext} AudioContext instance
 */
function getOrCreateAudioContext() {
  if (!globalAudioContext || globalAudioContext.state === 'closed') {
    globalAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    console.log('[NovaControl] AudioContext oluşturuldu, state:', globalAudioContext.state);
    
    // Suspended ise resume et (kullanıcı etkileşimi gerekebilir)
    if (globalAudioContext.state === 'suspended') {
      resumeAudioContext();
    }
  }
  
  return globalAudioContext;
}

/**
 * AudioContext'i resume eder (Chrome autoplay policy)
 */
async function resumeAudioContext() {
  if (!globalAudioContext) return;
  
  try {
    if (globalAudioContext.state === 'suspended') {
      await globalAudioContext.resume();
      console.log('[NovaControl] AudioContext resumed');
    }
  } catch (error) {
    console.error('[NovaControl] AudioContext resume hatası:', error);
  }
}

/**
 * Video için WebAudio pipeline oluşturur
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {Object} Audio nodes objesi
 */
function createAudioPipeline(video) {
  // Zaten pipeline var mı kontrol et
  if (audioContextMap.has(video)) {
    return audioContextMap.get(video);
  }
  
  try {
    const audioContext = getOrCreateAudioContext();
    
    // MediaElementSource oluştur
    const source = audioContext.createMediaElementSource(video);
    
    // GainNode oluştur (volume boost için)
    const gainNode = audioContext.createGain();
    gainNode.gain.value = VOLUME_LIMITS.DEFAULT;
    
    // BiquadFilter oluştur (Bass için lowshelf)
    const bassFilter = audioContext.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 200; // 200Hz altı bass
    bassFilter.gain.value = 0; // Başlangıçta nötr
    
    // BiquadFilter oluştur (Treble için highshelf)
    const trebleFilter = audioContext.createBiquadFilter();
    trebleFilter.type = 'highshelf';
    trebleFilter.frequency.value = 3000; // 3kHz üstü treble
    trebleFilter.gain.value = 0; // Başlangıçta nötr
    
    // DynamicsCompressor oluştur (distortion önleme)
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -20; // dB
    compressor.knee.value = 30;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.003; // 3ms
    compressor.release.value = 0.25; // 250ms
    
    // Pipeline bağlantılarını kur
    source.connect(gainNode);
    gainNode.connect(bassFilter);
    bassFilter.connect(trebleFilter);
    trebleFilter.connect(compressor);
    compressor.connect(audioContext.destination);
    
    // Node'ları kaydet
    const audioNodes = {
      context: audioContext,
      source: source,
      gainNode: gainNode,
      bassFilter: bassFilter,
      trebleFilter: trebleFilter,
      compressor: compressor,
      currentVolume: VOLUME_LIMITS.DEFAULT,
      bassBoost: 0,
      trebleBoost: 0
    };
    
    audioContextMap.set(video, audioNodes);
    
    console.log('[NovaControl] WebAudio pipeline oluşturuldu');
    
    return audioNodes;
    
  } catch (error) {
    console.error('[NovaControl] WebAudio pipeline oluşturma hatası:', error);
    return null;
  }
}

/**
 * Video ses seviyesini ayarlar (volume boost)
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} volume - Ses seviyesi (0.0 - 10.0, 1.0 = %100)
 * @returns {boolean} Başarılı olup olmadığı
 */
function setVolume(video, volume) {
  if (!video || !(video instanceof HTMLVideoElement)) {
    console.error('[NovaControl] Geçersiz video elementi');
    return false;
  }
  
  // Volume sınırlarını kontrol et
  const clampedVolume = Math.max(VOLUME_LIMITS.MIN, Math.min(VOLUME_LIMITS.MAX, volume));
  
  try {
    // AudioPipeline oluştur (yoksa)
    let audioNodes = audioContextMap.get(video);
    if (!audioNodes) {
      audioNodes = createAudioPipeline(video);
      if (!audioNodes) {
        return false;
      }
    }
    
    // AudioContext suspended ise resume et
    if (audioNodes.context.state === 'suspended') {
      resumeAudioContext();
    }
    
    // GainNode değerini ayarla
    audioNodes.gainNode.gain.setValueAtTime(clampedVolume, audioNodes.context.currentTime);
    audioNodes.currentVolume = clampedVolume;
    
    // Native video volume'ü 1.0'da tut (WebAudio ile kontrol ediyoruz)
    video.volume = 1.0;
    
    console.log(`[NovaControl] Ses seviyesi ${(clampedVolume * 100).toFixed(0)}% olarak ayarlandı`);
    
    // Event dispatch et
    dispatchVolumeChangeEvent(video, clampedVolume);
    
    return true;
    
  } catch (error) {
    console.error('[NovaControl] Ses seviyesi ayarlama hatası:', error);
    return false;
  }
}

/**
 * Ses seviyesini artırır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} increment - Artış miktarı (varsayılan: 0.5 = %50)
 * @returns {number} Yeni ses seviyesi
 */
function increaseVolume(video, increment = 0.5) {
  const audioNodes = audioContextMap.get(video);
  const currentVolume = audioNodes ? audioNodes.currentVolume : VOLUME_LIMITS.DEFAULT;
  const newVolume = Math.min(currentVolume + increment, VOLUME_LIMITS.MAX);
  
  setVolume(video, newVolume);
  return newVolume;
}

/**
 * Ses seviyesini azaltır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} decrement - Azalış miktarı (varsayılan: 0.5 = %50)
 * @returns {number} Yeni ses seviyesi
 */
function decreaseVolume(video, decrement = 0.5) {
  const audioNodes = audioContextMap.get(video);
  const currentVolume = audioNodes ? audioNodes.currentVolume : VOLUME_LIMITS.DEFAULT;
  const newVolume = Math.max(currentVolume - decrement, VOLUME_LIMITS.MIN);
  
  setVolume(video, newVolume);
  return newVolume;
}

/**
 * Ses seviyesini varsayılan değere (%100) sıfırlar
 * @param {HTMLVideoElement} video - Video elementi
 */
function resetVolume(video) {
  setVolume(video, VOLUME_LIMITS.DEFAULT);
}

/**
 * Mevcut ses seviyesini döndürür
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {number} Ses seviyesi (0.0 - 10.0)
 */
function getCurrentVolume(video) {
  const audioNodes = audioContextMap.get(video);
  return audioNodes ? audioNodes.currentVolume : VOLUME_LIMITS.DEFAULT;
}

/**
 * Bass boost ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} gain - Bass gain değeri (-40 to +40 dB)
 * @returns {boolean} Başarılı olup olmadığı
 */
function setBassBoost(video, gain) {
  const audioNodes = audioContextMap.get(video);
  if (!audioNodes) {
    return false;
  }
  
  try {
    const clampedGain = Math.max(-40, Math.min(40, gain));
    audioNodes.bassFilter.gain.setValueAtTime(clampedGain, audioNodes.context.currentTime);
    audioNodes.bassBoost = clampedGain;
    
    console.log(`[NovaControl] Bass boost ${clampedGain}dB olarak ayarlandı`);
    return true;
    
  } catch (error) {
    console.error('[NovaControl] Bass boost ayarlama hatası:', error);
    return false;
  }
}

/**
 * Treble boost ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} gain - Treble gain değeri (-40 to +40 dB)
 * @returns {boolean} Başarılı olup olmadığı
 */
function setTrebleBoost(video, gain) {
  const audioNodes = audioContextMap.get(video);
  if (!audioNodes) {
    return false;
  }
  
  try {
    const clampedGain = Math.max(-40, Math.min(40, gain));
    audioNodes.trebleFilter.gain.setValueAtTime(clampedGain, audioNodes.context.currentTime);
    audioNodes.trebleBoost = clampedGain;
    
    console.log(`[NovaControl] Treble boost ${clampedGain}dB olarak ayarlandı`);
    return true;
    
  } catch (error) {
    console.error('[NovaControl] Treble boost ayarlama hatası:', error);
    return false;
  }
}

/**
 * Picture-in-Picture modunda AudioContext'i yeniden bağlar
 * @param {HTMLVideoElement} video - Video elementi
 */
function reconnectForPiP(video) {
  console.log('[NovaControl] PiP modu için AudioContext yeniden bağlanıyor...');
  
  // Mevcut pipeline'ı temizle
  cleanupAudioPipeline(video);
  
  // Yeni pipeline oluştur
  createAudioPipeline(video);
}

/**
 * Ses değişikliği event'i dispatch eder
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} volume - Yeni ses seviyesi
 */
function dispatchVolumeChangeEvent(video, volume) {
  const event = new CustomEvent('novacontrol:volumeChanged', {
    detail: { video, volume, percentage: Math.round(volume * 100) }
  });
  document.dispatchEvent(event);
}

/**
 * Audio pipeline'ı temizler
 * @param {HTMLVideoElement} video - Video elementi
 */
function cleanupAudioPipeline(video) {
  const audioNodes = audioContextMap.get(video);
  
  if (audioNodes) {
    try {
      // Node'ları disconnect et
      audioNodes.source.disconnect();
      audioNodes.gainNode.disconnect();
      audioNodes.bassFilter.disconnect();
      audioNodes.trebleFilter.disconnect();
      audioNodes.compressor.disconnect();
      
      audioContextMap.delete(video);
      
      console.log('[NovaControl] Audio pipeline temizlendi');
      
    } catch (error) {
      console.error('[NovaControl] Audio pipeline temizleme hatası:', error);
    }
  }
}

/**
 * Global AudioContext'i kapatır (sayfa unload)
 */
async function closeGlobalAudioContext() {
  if (globalAudioContext && globalAudioContext.state !== 'closed') {
    try {
      await globalAudioContext.close();
      globalAudioContext = null;
      console.log('[NovaControl] Global AudioContext kapatıldı');
    } catch (error) {
      console.error('[NovaControl] AudioContext kapatma hatası:', error);
    }
  }
}

// PiP event listener'ları
document.addEventListener('enterpictureinpicture', (event) => {
  const video = event.target;
  console.log('[NovaControl] Video PiP moduna girdi');
  reconnectForPiP(video);
});

document.addEventListener('leavepictureinpicture', (event) => {
  const video = event.target;
  console.log('[NovaControl] Video PiP modundan çıktı');
  reconnectForPiP(video);
});

// Global namespace export (Chrome Extension compat)
window.NovaControl_AudioController = {
  createAudioPipeline,
  setVolume,
  increaseVolume,
  decreaseVolume,
  resetVolume,
  getCurrentVolume,
  setBassBoost,
  setTrebleBoost,
  cleanupAudioPipeline,
  closeGlobalAudioContext,
  VOLUME_LIMITS
};
