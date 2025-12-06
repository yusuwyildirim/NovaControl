/**
 * NovaControl - Video Detection Engine
 * 
 * Bu modül sayfadaki tüm HTML5 video elementlerini algılar,
 * dinamik eklenen videoları izler ve her video için controller bağlar.
 * 
 * @module videoDetector
 */

console.log('[NovaControl VideoDetector] Modül yüklendi');

/**
 * Video-Controller mapping için WeakMap kullanıyoruz.
 * WeakMap garbage collection'a izin verir, memory leak önler.
 */
const videoControllerMap = new WeakMap();

/**
 * Algılanan tüm video elementlerini saklar
 */
let detectedVideos = new Set();

/**
 * MutationObserver instance - DOM değişikliklerini izler
 */
let videoObserver = null;

/**
 * Aktif (şu anda oynatılan) video elementini döndürür
 * @returns {HTMLVideoElement|null} Aktif video veya null
 */
function getActiveVideo() {
  // Önce oynatılan videoları kontrol et
  for (const video of detectedVideos) {
    if (!video.paused && !video.ended) {
      return video;
    }
  }
  
  // Hiç oynatılan yoksa, en büyük videoyu döndür
  let largestVideo = null;
  let maxArea = 0;
  
  for (const video of detectedVideos) {
    const area = video.offsetWidth * video.offsetHeight;
    if (area > maxArea) {
      maxArea = area;
      largestVideo = video;
    }
  }
  
  return largestVideo;
}

/**
 * Tek bir video elementi için controller bağlar
 * @param {HTMLVideoElement} videoElement - Video elementi
 */
function attachVideoController(videoElement) {
  // Zaten bağlı mı kontrol et
  if (videoControllerMap.has(videoElement)) {
    return;
  }
  
  console.log('[NovaControl] Video algılandı:', videoElement.src || videoElement.currentSrc);
  
  // Video controller objesi oluştur
  const controller = {
    video: videoElement,
    originalPlaybackRate: videoElement.playbackRate,
    audioContext: null,
    audioNodes: {},
    filters: {},
    settings: {}
  };
  
  // WeakMap'e kaydet
  videoControllerMap.set(videoElement, controller);
  detectedVideos.add(videoElement);
  
  // Video eventi dinleyicileri ekle
  setupVideoEventListeners(videoElement, controller);
  
  // Controller'ı diğer modüllere bildir
  notifyVideoDetected(videoElement, controller);
  
  return controller;
}

/**
 * Video event listener'larını kurar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {Object} controller - Controller objesi
 */
function setupVideoEventListeners(video, controller) {
  // Video yüklendiğinde
  video.addEventListener('loadedmetadata', () => {
    console.log('[NovaControl] Video metadata yüklendi:', video.duration + 's');
  });
  
  // Video oynatılmaya başladığında
  video.addEventListener('play', () => {
    console.log('[NovaControl] Video oynatılıyor');
  });
  
  // Video durakladığında
  video.addEventListener('pause', () => {
    console.log('[NovaControl] Video duraklatıldı');
  });
  
  // Video sonlandığında
  video.addEventListener('ended', () => {
    console.log('[NovaControl] Video bitti');
  });
  
  // Video DOM'dan kaldırılırsa temizlik yap
  const intersectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting && !document.contains(video)) {
        cleanupVideoController(video);
      }
    });
  });
  
  intersectionObserver.observe(video);
  controller.intersectionObserver = intersectionObserver;
}

/**
 * Video controller'ı temizler (memory leak önleme)
 * @param {HTMLVideoElement} video - Video elementi
 */
function cleanupVideoController(video) {
  const controller = videoControllerMap.get(video);
  
  if (controller) {
    console.log('[NovaControl] Video controller temizleniyor');
    
    // AudioContext cleanup
    if (controller.audioContext && controller.audioContext.state !== 'closed') {
      controller.audioContext.close();
    }
    
    // IntersectionObserver cleanup
    if (controller.intersectionObserver) {
      controller.intersectionObserver.disconnect();
    }
    
    // WeakMap'ten kaldır
    videoControllerMap.delete(video);
    detectedVideos.delete(video);
  }
}

/**
 * Sayfadaki tüm video elementlerini algılar
 */
function detectAllVideos() {
  const videos = document.querySelectorAll('video');
  
  console.log(`[NovaControl VideoDetector] ${videos.length} video elementi bulundu`);
  
  if (videos.length === 0) {
    console.warn('[NovaControl VideoDetector] Henüz video yok, 500ms sonra tekrar denenecek');
  }
  
  videos.forEach(video => {
    attachVideoController(video);
  });
  
  return videos.length;
}

/**
 * MutationObserver ile dinamik eklenen videoları izler
 */
function startVideoObserver() {
  if (videoObserver) {
    return; // Zaten çalışıyor
  }
  
  videoObserver = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      // Eklenen node'ları kontrol et
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          // Direkt video elementi mi?
          if (node.tagName === 'VIDEO') {
            attachVideoController(node);
          }
          // Alt elementlerde video var mı?
          else if (node.querySelectorAll) {
            const videos = node.querySelectorAll('video');
            videos.forEach(video => attachVideoController(video));
          }
        }
      });
      
      // Kaldırılan node'ları temizle
      mutation.removedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'VIDEO') {
          cleanupVideoController(node);
        }
      });
    });
  });
  
  // DOM'u izlemeye başla
  videoObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  console.log('[NovaControl] MutationObserver başlatıldı');
}

/**
 * Video observer'ı durdurur
 */
function stopVideoObserver() {
  if (videoObserver) {
    videoObserver.disconnect();
    videoObserver = null;
    console.log('[NovaControl] MutationObserver durduruldu');
  }
}

/**
 * Video algılandığında diğer modülleri bilgilendirir
 * @param {HTMLVideoElement} video - Video elementi
 * @param {Object} controller - Controller objesi
 */
function notifyVideoDetected(video, controller) {
  // Custom event dispatch et
  const event = new CustomEvent('novacontrol:videoDetected', {
    detail: { video, controller }
  });
  document.dispatchEvent(event);
}

/**
 * Tüm controller'ları temizler (sayfa unload)
 */
function cleanupAll() {
  console.log('[NovaControl] Tüm controller\'lar temizleniyor');
  
  detectedVideos.forEach(video => {
    cleanupVideoController(video);
  });
  
  stopVideoObserver();
  detectedVideos.clear();
}

/**
 * Modülü başlatır
 */
function initialize() {
  console.log('[NovaControl VideoDetector] Video Detection Engine başlatılıyor...');
  
  // İlk tespit
  let videoCount = detectAllVideos();
  
  // Video yoksa, ilk 5 saniye boyunca 500ms'de bir tekrar dene
  if (videoCount === 0) {
    let attempts = 0;
    const retryInterval = setInterval(() => {
      attempts++;
      videoCount = detectAllVideos();
      
      if (videoCount > 0 || attempts >= 10) {
        clearInterval(retryInterval);
        if (videoCount > 0) {
          console.log(`[NovaControl VideoDetector] ${videoCount} video ${attempts}. denemede bulundu ✓`);
        } else {
          console.warn('[NovaControl VideoDetector] 5 saniye içinde video bulunamadı');
        }
      }
    }, 500);
  }
  
  // Observer başlat
  startVideoObserver();
  
  // Sayfa unload olduğunda cleanup
  window.addEventListener('beforeunload', cleanupAll);
  
  console.log('[NovaControl VideoDetector] Video Detection Engine hazır ✓');
}

/**
 * Belirli bir video için controller'ı döndürür
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {Object|null} Controller objesi veya null
 */
function getVideoController(video) {
  return videoControllerMap.get(video) || null;
}

/**
 * Tüm algılanan videoları döndürür
 * @returns {Set<HTMLVideoElement>} Video elementleri
 */
function getAllVideos() {
  return new Set(detectedVideos);
}

// Global namespace export (Chrome Extension compat uyumluluğu için)
window.NovaControl_VideoDetector = {
  initialize,
  getActiveVideo,
  getAllVideos,
  getVideoController,
  cleanupAll
};
