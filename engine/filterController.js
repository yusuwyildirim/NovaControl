/**
 * NovaControl - Filter Controller
 * 
 * CSS filter property kullanarak video görselini kontrol eder.
 * Brightness, contrast, saturation, hue-rotate, grayscale, sepia vb.
 * 
 * @module filterController
 */

console.log('[NovaControl FilterController] Modül yüklendi');

/**
 * Filtre sınırları
 */
const FILTER_LIMITS = {
  brightness: { min: 0, max: 200, default: 100, unit: '%' },
  contrast: { min: 0, max: 200, default: 100, unit: '%' },
  saturation: { min: 0, max: 200, default: 100, unit: '%' },
  hueRotate: { min: 0, max: 360, default: 0, unit: 'deg' },
  blur: { min: 0, max: 10, default: 0, unit: 'px' },
  grayscale: { min: 0, max: 100, default: 0, unit: '%' },
  sepia: { min: 0, max: 100, default: 0, unit: '%' },
  invert: { min: 0, max: 100, default: 0, unit: '%' }
};

/**
 * Video başına aktif filtreleri saklar
 */
const videoFiltersMap = new WeakMap();

/**
 * Preset filtreler
 */
const FILTER_PRESETS = {
  none: {
    name: 'Normal',
    filters: {}
  },
  nightMode: {
    name: 'Gece Modu (Blue-light azaltma)',
    filters: {
      brightness: 80,
      contrast: 90,
      saturation: 85,
      hueRotate: 15
    }
  },
  warm: {
    name: 'Sıcak Ton',
    filters: {
      brightness: 105,
      saturation: 120,
      hueRotate: 10
    }
  },
  cold: {
    name: 'Soğuk Ton',
    filters: {
      brightness: 95,
      saturation: 110,
      hueRotate: -10
    }
  },
  vivid: {
    name: 'Canlı Renkler',
    filters: {
      contrast: 120,
      saturation: 140
    }
  },
  grayscale: {
    name: 'Siyah-Beyaz',
    filters: {
      grayscale: 100
    }
  },
  sepia: {
    name: 'Sepia (Nostaljik)',
    filters: {
      sepia: 80
    }
  },
  highContrast: {
    name: 'Yüksek Kontrast',
    filters: {
      contrast: 150,
      brightness: 110
    }
  }
};

/**
 * Video için filter objesi oluşturur
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {Object} Filter objesi
 */
function getOrCreateFilters(video) {
  if (!videoFiltersMap.has(video)) {
    videoFiltersMap.set(video, {
      brightness: FILTER_LIMITS.brightness.default,
      contrast: FILTER_LIMITS.contrast.default,
      saturation: FILTER_LIMITS.saturation.default,
      hueRotate: FILTER_LIMITS.hueRotate.default,
      blur: FILTER_LIMITS.blur.default,
      grayscale: FILTER_LIMITS.grayscale.default,
      sepia: FILTER_LIMITS.sepia.default,
      invert: FILTER_LIMITS.invert.default
    });
  }
  return videoFiltersMap.get(video);
}

/**
 * CSS filter string oluşturur
 * @param {Object} filters - Filter değerleri
 * @returns {string} CSS filter string
 */
function buildFilterString(filters) {
  const filterParts = [];
  
  if (filters.brightness !== FILTER_LIMITS.brightness.default) {
    filterParts.push(`brightness(${filters.brightness}%)`);
  }
  
  if (filters.contrast !== FILTER_LIMITS.contrast.default) {
    filterParts.push(`contrast(${filters.contrast}%)`);
  }
  
  if (filters.saturation !== FILTER_LIMITS.saturation.default) {
    filterParts.push(`saturate(${filters.saturation}%)`);
  }
  
  if (filters.hueRotate !== FILTER_LIMITS.hueRotate.default) {
    filterParts.push(`hue-rotate(${filters.hueRotate}deg)`);
  }
  
  if (filters.blur > FILTER_LIMITS.blur.default) {
    filterParts.push(`blur(${filters.blur}px)`);
  }
  
  if (filters.grayscale > FILTER_LIMITS.grayscale.default) {
    filterParts.push(`grayscale(${filters.grayscale}%)`);
  }
  
  if (filters.sepia > FILTER_LIMITS.sepia.default) {
    filterParts.push(`sepia(${filters.sepia}%)`);
  }
  
  if (filters.invert > FILTER_LIMITS.invert.default) {
    filterParts.push(`invert(${filters.invert}%)`);
  }
  
  return filterParts.join(' ');
}

/**
 * Video'ya filtreleri uygular
 * @param {HTMLVideoElement} video - Video elementi
 */
function applyFilters(video) {
  const filters = getOrCreateFilters(video);
  const filterString = buildFilterString(filters);
  
  video.style.filter = filterString;
  
  console.log('[NovaControl] Filtreler uygulandı:', filterString || 'none');
}

/**
 * Tek bir filtre değerini ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {string} filterName - Filtre adı
 * @param {number} value - Filtre değeri
 * @returns {boolean} Başarılı olup olmadığı
 */
function setFilter(video, filterName, value) {
  if (!video || !(video instanceof HTMLVideoElement)) {
    console.error('[NovaControl] Geçersiz video elementi');
    return false;
  }
  
  if (!FILTER_LIMITS[filterName]) {
    console.error(`[NovaControl] Bilinmeyen filtre: ${filterName}`);
    return false;
  }
  
  const limits = FILTER_LIMITS[filterName];
  const clampedValue = Math.max(limits.min, Math.min(limits.max, value));
  
  const filters = getOrCreateFilters(video);
  filters[filterName] = clampedValue;
  
  applyFilters(video);
  
  // Event dispatch et
  dispatchFilterChangeEvent(video, filterName, clampedValue);
  
  return true;
}

/**
 * Parlaklık ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} brightness - Parlaklık değeri (0-200, 100=normal)
 */
function setBrightness(video, brightness) {
  return setFilter(video, 'brightness', brightness);
}

/**
 * Kontrast ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} contrast - Kontrast değeri (0-200, 100=normal)
 */
function setContrast(video, contrast) {
  return setFilter(video, 'contrast', contrast);
}

/**
 * Saturation (renk canlılığı) ayarlar
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} saturation - Saturation değeri (0-200, 100=normal)
 */
function setSaturation(video, saturation) {
  return setFilter(video, 'saturation', saturation);
}

/**
 * Parlaklığı artırır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} increment - Artış miktarı (varsayılan: 10)
 */
function increaseBrightness(video, increment = 10) {
  const filters = getOrCreateFilters(video);
  const newValue = Math.min(filters.brightness + increment, FILTER_LIMITS.brightness.max);
  setBrightness(video, newValue);
  return newValue;
}

/**
 * Parlaklığı azaltır
 * @param {HTMLVideoElement} video - Video elementi
 * @param {number} decrement - Azalış miktarı (varsayılan: 10)
 */
function decreaseBrightness(video, decrement = 10) {
  const filters = getOrCreateFilters(video);
  const newValue = Math.max(filters.brightness - decrement, FILTER_LIMITS.brightness.min);
  setBrightness(video, newValue);
  return newValue;
}

/**
 * Preset filtre uygular
 * @param {HTMLVideoElement} video - Video elementi
 * @param {string} presetName - Preset adı
 * @returns {boolean} Başarılı olup olmadığı
 */
function applyPreset(video, presetName) {
  const preset = FILTER_PRESETS[presetName];
  
  if (!preset) {
    console.error(`[NovaControl] Bilinmeyen preset: ${presetName}`);
    return false;
  }
  
  console.log(`[NovaControl] Preset uygulanıyor: ${preset.name}`);
  
  // Önce tüm filtreleri sıfırla
  resetFilters(video);
  
  // Preset filtrelerini uygula
  const filters = getOrCreateFilters(video);
  Object.assign(filters, preset.filters);
  
  applyFilters(video);
  
  // Event dispatch et
  dispatchPresetChangeEvent(video, presetName);
  
  return true;
}

/**
 * Tüm filtreleri varsayılan değerlere sıfırlar
 * @param {HTMLVideoElement} video - Video elementi
 */
function resetFilters(video) {
  const filters = getOrCreateFilters(video);
  
  filters.brightness = FILTER_LIMITS.brightness.default;
  filters.contrast = FILTER_LIMITS.contrast.default;
  filters.saturation = FILTER_LIMITS.saturation.default;
  filters.hueRotate = FILTER_LIMITS.hueRotate.default;
  filters.blur = FILTER_LIMITS.blur.default;
  filters.grayscale = FILTER_LIMITS.grayscale.default;
  filters.sepia = FILTER_LIMITS.sepia.default;
  filters.invert = FILTER_LIMITS.invert.default;
  
  applyFilters(video);
  
  console.log('[NovaControl] Tüm filtreler sıfırlandı');
}

/**
 * Mevcut filtreleri döndürür
 * @param {HTMLVideoElement} video - Video elementi
 * @returns {Object} Filter değerleri
 */
function getCurrentFilters(video) {
  return { ...getOrCreateFilters(video) };
}

/**
 * Tüm preset'leri döndürür
 * @returns {Object} Preset objesi
 */
function getFilterPresets() {
  return { ...FILTER_PRESETS };
}

/**
 * Filter değişikliği event'i dispatch eder
 * @param {HTMLVideoElement} video - Video elementi
 * @param {string} filterName - Filtre adı
 * @param {number} value - Yeni değer
 */
function dispatchFilterChangeEvent(video, filterName, value) {
  const event = new CustomEvent('novacontrol:filterChanged', {
    detail: { video, filterName, value }
  });
  document.dispatchEvent(event);
}

/**
 * Preset değişikliği event'i dispatch eder
 * @param {HTMLVideoElement} video - Video elementi
 * @param {string} presetName - Preset adı
 */
function dispatchPresetChangeEvent(video, presetName) {
  const event = new CustomEvent('novacontrol:presetApplied', {
    detail: { video, presetName }
  });
  document.dispatchEvent(event);
}

/**
 * Video için filtreleri temizler
 * @param {HTMLVideoElement} video - Video elementi
 */
function cleanup(video) {
  video.style.filter = '';
  videoFiltersMap.delete(video);
  console.log('[NovaControl] Filtreler temizlendi');
}

// Global namespace export (Chrome Extension compat)
window.NovaControl_FilterController = {
  setFilter,
  setBrightness,
  setContrast,
  setSaturation,
  increaseBrightness,
  decreaseBrightness,
  applyPreset,
  resetFilters,
  getCurrentFilters,
  getFilterPresets,
  cleanup,
  FILTER_LIMITS,
  FILTER_PRESETS
};
