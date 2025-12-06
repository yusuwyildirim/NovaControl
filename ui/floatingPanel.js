/**
 * NovaControl - Floating Panel Script
 * 
 * Sayfa içinde sürüklenebilir (draggable) floating kontrol paneli.
 * 
 * @module floatingPanel
 */

class FloatingPanel {
  constructor() {
    this.panel = document.getElementById('novacontrol-floating-panel');
    this.header = document.getElementById('panelHeader');
    this.content = document.getElementById('panelContent');
    this.closeBtn = document.getElementById('closeBtn');
    this.minimizeBtn = document.getElementById('minimizeBtn');
    
    // Drag state
    this.isDragging = false;
    this.currentX = 0;
    this.currentY = 0;
    this.initialX = 0;
    this.initialY = 0;
    this.xOffset = 0;
    this.yOffset = 0;
    
    // Minimized state
    this.isMinimized = false;
    
    this.init();
  }
  
  init() {
    // Load saved position
    this.loadPosition();
    
    // Setup dragging
    this.setupDragging();
    
    // Setup controls
    this.setupControls();
    
    // Setup buttons
    this.closeBtn.addEventListener('click', () => this.hide());
    this.minimizeBtn.addEventListener('click', () => this.toggleMinimize());
    
    console.log('[NovaControl FloatingPanel] Başlatıldı');
  }
  
  setupDragging() {
    this.header.addEventListener('mousedown', (e) => this.dragStart(e));
    document.addEventListener('mousemove', (e) => this.drag(e));
    document.addEventListener('mouseup', () => this.dragEnd());
    
    // Touch support
    this.header.addEventListener('touchstart', (e) => this.dragStart(e));
    document.addEventListener('touchmove', (e) => this.drag(e));
    document.addEventListener('touchend', () => this.dragEnd());
  }
  
  dragStart(e) {
    const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
    
    this.initialX = clientX - this.xOffset;
    this.initialY = clientY - this.yOffset;
    
    if (e.target === this.header || this.header.contains(e.target)) {
      this.isDragging = true;
      this.panel.style.cursor = 'grabbing';
    }
  }
  
  drag(e) {
    if (!this.isDragging) return;
    
    e.preventDefault();
    
    const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
    
    this.currentX = clientX - this.initialX;
    this.currentY = clientY - this.initialY;
    
    this.xOffset = this.currentX;
    this.yOffset = this.currentY;
    
    this.setTranslate(this.currentX, this.currentY);
  }
  
  dragEnd() {
    if (this.isDragging) {
      this.isDragging = false;
      this.panel.style.cursor = 'default';
      
      // Save position
      this.savePosition();
    }
  }
  
  setTranslate(xPos, yPos) {
    this.panel.style.transform = `translate(${xPos}px, ${yPos}px)`;
  }
  
  savePosition() {
    const position = {
      x: this.xOffset,
      y: this.yOffset
    };
    localStorage.setItem('novacontrol_panel_position', JSON.stringify(position));
  }
  
  loadPosition() {
    const saved = localStorage.getItem('novacontrol_panel_position');
    if (saved) {
      const position = JSON.parse(saved);
      this.xOffset = position.x;
      this.yOffset = position.y;
      this.setTranslate(position.x, position.y);
    } else {
      // Default position: bottom-right
      const defaultX = window.innerWidth - this.panel.offsetWidth - 20;
      const defaultY = window.innerHeight - this.panel.offsetHeight - 20;
      this.xOffset = defaultX;
      this.yOffset = defaultY;
      this.setTranslate(defaultX, defaultY);
    }
  }
  
  toggleMinimize() {
    this.isMinimized = !this.isMinimized;
    
    if (this.isMinimized) {
      this.content.style.display = 'none';
      this.minimizeBtn.textContent = '□';
      this.panel.classList.add('minimized');
    } else {
      this.content.style.display = 'block';
      this.minimizeBtn.textContent = '_';
      this.panel.classList.remove('minimized');
    }
  }
  
  show() {
    this.panel.style.display = 'block';
  }
  
  hide() {
    this.panel.style.display = 'none';
  }
  
  setupControls() {
    // Speed controls
    const speedSlider = document.getElementById('floatSpeedSlider');
    const speedValue = document.getElementById('floatSpeedValue');
    const speedDecBtn = document.getElementById('speedDecBtn');
    const speedIncBtn = document.getElementById('speedIncBtn');
    
    speedSlider.addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      speedValue.textContent = `${speed.toFixed(1)}x`;
      this.sendMessage({ type: 'SET_SPEED', speed });
    });
    
    speedDecBtn.addEventListener('click', () => {
      const newSpeed = Math.max(0.1, parseFloat(speedSlider.value) - 0.25);
      speedSlider.value = newSpeed;
      speedValue.textContent = `${newSpeed.toFixed(1)}x`;
      this.sendMessage({ type: 'SET_SPEED', speed: newSpeed });
    });
    
    speedIncBtn.addEventListener('click', () => {
      const newSpeed = Math.min(10, parseFloat(speedSlider.value) + 0.25);
      speedSlider.value = newSpeed;
      speedValue.textContent = `${newSpeed.toFixed(1)}x`;
      this.sendMessage({ type: 'SET_SPEED', speed: newSpeed });
    });
    
    // Volume controls
    const volumeSlider = document.getElementById('floatVolumeSlider');
    const volumeValue = document.getElementById('floatVolumeValue');
    const volumeDecBtn = document.getElementById('volumeDecBtn');
    const volumeIncBtn = document.getElementById('volumeIncBtn');
    
    volumeSlider.addEventListener('input', (e) => {
      const volume = parseFloat(e.target.value);
      const percentage = Math.round(volume * 100);
      volumeValue.textContent = `${percentage}%`;
      this.sendMessage({ type: 'SET_VOLUME', volume });
    });
    
    volumeDecBtn.addEventListener('click', () => {
      const newVolume = Math.max(0, parseFloat(volumeSlider.value) - 0.5);
      volumeSlider.value = newVolume;
      const percentage = Math.round(newVolume * 100);
      volumeValue.textContent = `${percentage}%`;
      this.sendMessage({ type: 'SET_VOLUME', volume: newVolume });
    });
    
    volumeIncBtn.addEventListener('click', () => {
      const newVolume = Math.min(10, parseFloat(volumeSlider.value) + 0.5);
      volumeSlider.value = newVolume;
      const percentage = Math.round(newVolume * 100);
      volumeValue.textContent = `${percentage}%`;
      this.sendMessage({ type: 'SET_VOLUME', volume: newVolume });
    });
    
    // Brightness controls
    const brightnessSlider = document.getElementById('floatBrightnessSlider');
    const brightnessValue = document.getElementById('floatBrightnessValue');
    const brightnessDecBtn = document.getElementById('brightnessDecBtn');
    const brightnessIncBtn = document.getElementById('brightnessIncBtn');
    
    brightnessSlider.addEventListener('input', (e) => {
      const brightness = parseInt(e.target.value);
      brightnessValue.textContent = `${brightness}%`;
      this.sendMessage({ type: 'SET_BRIGHTNESS', value: brightness });
    });
    
    brightnessDecBtn.addEventListener('click', () => {
      const newBrightness = Math.max(0, parseInt(brightnessSlider.value) - 10);
      brightnessSlider.value = newBrightness;
      brightnessValue.textContent = `${newBrightness}%`;
      this.sendMessage({ type: 'SET_BRIGHTNESS', value: newBrightness });
    });
    
    brightnessIncBtn.addEventListener('click', () => {
      const newBrightness = Math.min(200, parseInt(brightnessSlider.value) + 10);
      brightnessSlider.value = newBrightness;
      brightnessValue.textContent = `${newBrightness}%`;
      this.sendMessage({ type: 'SET_BRIGHTNESS', value: newBrightness });
    });
    
    // Reset button
    document.getElementById('resetBtn').addEventListener('click', () => {
      if (confirm('Tüm ayarları sıfırlamak istediğinize emin misiniz?')) {
        speedSlider.value = 1.0;
        speedValue.textContent = '1.0x';
        volumeSlider.value = 1.0;
        volumeValue.textContent = '100%';
        brightnessSlider.value = 100;
        brightnessValue.textContent = '100%';
        
        this.sendMessage({ type: 'RESET_ALL' });
      }
    });
    
    // Open popup button
    document.getElementById('openPopupBtn').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_POPUP' });
    });
  }
  
  sendMessage(message) {
    // Content script'e mesaj gönder
    window.postMessage({ 
      source: 'novacontrol-floating-panel',
      ...message 
    }, '*');
  }
  
  updateValues(state) {
    // Dışarıdan gelen state ile UI'ı güncelle
    if (state.speed !== undefined) {
      document.getElementById('floatSpeedSlider').value = state.speed;
      document.getElementById('floatSpeedValue').textContent = `${state.speed.toFixed(1)}x`;
    }
    
    if (state.volume !== undefined) {
      document.getElementById('floatVolumeSlider').value = state.volume;
      const percentage = Math.round(state.volume * 100);
      document.getElementById('floatVolumeValue').textContent = `${percentage}%`;
    }
    
    if (state.brightness !== undefined) {
      document.getElementById('floatBrightnessSlider').value = state.brightness;
      document.getElementById('floatBrightnessValue').textContent = `${state.brightness}%`;
    }
  }
}

// Initialize floating panel
const floatingPanel = new FloatingPanel();

// Listen for messages from content script
window.addEventListener('message', (event) => {
  if (event.data.source === 'novacontrol-content-script') {
    if (event.data.type === 'UPDATE_STATE') {
      floatingPanel.updateValues(event.data.state);
    }
  }
});

// Export for content script
window.novacontrolFloatingPanel = floatingPanel;
