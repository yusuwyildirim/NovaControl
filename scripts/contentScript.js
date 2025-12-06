/**
 * NovaControl - Content Script
 * HTML5 video control with WebAudio volume boost
 */

// Audio context'i video başına tutacağız (WeakMap ile memory leak önleme)
const audioContexts = new WeakMap();
const gainNodes = new WeakMap();

const videoSettings = {
  speed: 1.0,
  volume: 1.0, // 1.0 = 100%, 10.0 = 1000%
  brightness: 100,
  contrast: 100,
  saturation: 100
};

/**
 * Tüm videoları bul (main document + same-origin iframes + shadow DOM)
 */
function getAllVideos() {
  let videos = [];
  
  // 1. Ana dokümandaki videolar
  const mainVideos = document.querySelectorAll('video');
  videos = videos.concat(Array.from(mainVideos));
  
  // 2. Same-origin iframe'lerdeki videolar
  const iframes = document.querySelectorAll('iframe');
  iframes.forEach((iframe) => {
    try {
      const iframeVideos = iframe.contentDocument?.querySelectorAll('video');
      if (iframeVideos) {
        videos = videos.concat(Array.from(iframeVideos));
      }
    } catch (e) {
      // Cross-origin iframe - skip
    }
  });
  
  // 3. Shadow DOM içindeki videolar
  try {
    document.querySelectorAll('*').forEach(el => {
      if (el.shadowRoot) {
        const shadowVideos = el.shadowRoot.querySelectorAll('video');
        if (shadowVideos.length > 0) {
          videos = videos.concat(Array.from(shadowVideos));
        }
      }
    });
  } catch (e) {
    // Shadow DOM error - skip
  }
  
  return videos;
}

/**
 * Aktif videoyu bul (priority: playing+visible > playing > largest visible > first)
 */
function getActiveVideo() {
  const videos = getAllVideos();
  
  if (videos.length === 0) return null;
  
  // 1. Oynatılan + görünür video (EN ÖNCELİKLİ)
  for (const video of videos) {
    if (!video.paused && !video.ended && video.offsetParent !== null) {
      return video;
    }
  }
  
  // 2. Oynatılan herhangi bir video
  for (const video of videos) {
    if (!video.paused && !video.ended) {
      return video;
    }
  }
  
  // 3. Görünür videolar (offsetParent !== null && videoWidth > 0)
  const visibleVideos = videos.filter(v => 
    v.offsetParent !== null && v.videoWidth > 0 && v.videoHeight > 0
  );
  
  if (visibleVideos.length > 0) {
    // En büyük görünür video
    return visibleVideos.reduce((largest, v) => 
      (v.videoWidth * v.videoHeight) > (largest.videoWidth * largest.videoHeight) ? v : largest
    );
  }
  
  // 4. İLK VIDEO (fallback)
  return videos[0];
}

/**
 * WebAudio sistemini başlat (video başına)
 */
function initAudioContext(video) {
  if (!video) return false;
  
  // Bu video için zaten context varsa skip
  if (audioContexts.has(video)) return true;
  
  try {
    // AudioContext oluştur
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Source node oluştur (video'dan)
    const sourceNode = audioContext.createMediaElementSource(video);
    
    // Gain node oluştur (volume boost için)
    const gainNode = audioContext.createGain();
    gainNode.gain.value = videoSettings.volume;
    
    // Pipeline: video -> gain -> output
    sourceNode.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // WeakMap'te sakla (video silinince otomatik temizlenir)
    audioContexts.set(video, audioContext);
    gainNodes.set(video, gainNode);
    
    return true;
  } catch (error) {
    console.error('[NovaControl] WebAudio error:', error);
    return false;
  }
}

/**
 * Speed ayarla
 */
function setSpeed(video, speed) {
  if (!video) return;
  
  video.playbackRate = speed;
  videoSettings.speed = speed;
}

/**
 * Volume ayarla (WebAudio ile 100%-1000%)
 */
function setVolume(video, volume) {
  if (!video) return;
  
  // İlk kullanımda WebAudio'yu başlat
  const hasAudioContext = audioContexts.has(video);
  if (!hasAudioContext) {
    const success = initAudioContext(video);
    if (!success) {
      // Fallback to native volume
      video.volume = Math.min(volume, 1.0);
      return;
    }
  }
  
  // Gain node ile 10x'e kadar boost
  const gainNode = gainNodes.get(video);
  if (gainNode) {
    gainNode.gain.value = volume;
    videoSettings.volume = volume;
  }
}

/**
 * Filtreleri uygula
 */
function applyFilters(video) {
  if (!video) return;
  
  const filterString = `brightness(${videoSettings.brightness}%) contrast(${videoSettings.contrast}%) saturate(${videoSettings.saturation}%)`;
  video.style.filter = filterString;
}

/**
 * Filter preset uygula (hazır kombinasyonlar)
 */
function applyFilterPreset(video, preset) {
  if (!video) return;
  
  const presets = {
    none: { brightness: 100, contrast: 100, saturation: 100 },
    night: { brightness: 80, contrast: 110, saturation: 90 },
    cinema: { brightness: 95, contrast: 120, saturation: 105 },
    vivid: { brightness: 105, contrast: 110, saturation: 130 },
    grayscale: { brightness: 100, contrast: 100, saturation: 0 },
    warm: { brightness: 105, contrast: 100, saturation: 110 }
  };
  
  const values = presets[preset] || presets.none;
  
  videoSettings.brightness = values.brightness;
  videoSettings.contrast = values.contrast;
  videoSettings.saturation = values.saturation;
  
  applyFilters(video);
}

/**
 * Ayarları sıfırla
 */
function resetAll(video) {
  if (!video) return;
  
  videoSettings.speed = 1.0;
  videoSettings.volume = 1.0;
  videoSettings.brightness = 100;
  videoSettings.contrast = 100;
  videoSettings.saturation = 100;
  
  video.playbackRate = 1.0;
  video.style.filter = '';
  
  // Bu video için gain node varsa reset et
  const gainNode = gainNodes.get(video);
  if (gainNode) {
    gainNode.gain.value = 1.0;
  }
}

/**
 * Mesaj dinleyici - HER İŞLEMDE TAZE VİDEO BUL
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // PING için video gerekmez
  if (message.type === 'PING') {
    sendResponse({ ready: true });
    return true;
  }
  
  // Her işlemde TAZE video bul (referans tutma!)
  const video = getActiveVideo();
  
  if (!video) {
    sendResponse({ success: false, error: 'No video found' });
    return true;
  }
  
  switch (message.type) {
    case 'SET_SPEED':
      setSpeed(video, message.speed);
      sendResponse({ success: true });
      break;
      
    case 'SET_VOLUME':
      setVolume(video, message.volume);
      sendResponse({ success: true });
      break;
      
    case 'SET_BRIGHTNESS':
      videoSettings.brightness = message.value;
      applyFilters(video);
      sendResponse({ success: true });
      break;
      
    case 'SET_CONTRAST':
      videoSettings.contrast = message.value;
      applyFilters(video);
      sendResponse({ success: true });
      break;
      
    case 'SET_SATURATION':
      videoSettings.saturation = message.value;
      applyFilters(video);
      sendResponse({ success: true });
      break;
      
    case 'APPLY_FILTER_PRESET':
      applyFilterPreset(video, message.preset);
      sendResponse({ success: true });
      break;
      
    case 'RESET_FILTERS':
      videoSettings.brightness = 100;
      videoSettings.contrast = 100;
      videoSettings.saturation = 100;
      applyFilters(video);
      sendResponse({ success: true });
      break;
      
    case 'RESET_ALL':
      resetAll(video);
      sendResponse({ success: true });
      break;
      
    case 'GET_CURRENT_STATE':
      sendResponse({
        success: true,
        state: {
          speed: video.playbackRate,
          volume: videoSettings.volume,
          brightness: videoSettings.brightness,
          contrast: videoSettings.contrast,
          saturation: videoSettings.saturation,
          hasVideo: true
        }
      });
      break;
      
    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }
  
  return true; // Async response
});