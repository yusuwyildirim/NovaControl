# NovaControl Chrome Extension - AI Agent Instructions

## Project Overview
NovaControl is a Manifest V3 Chrome extension that provides advanced HTML5 video playback controls across all websites. It bypasses native player limitations to offer 10x speed, 1000% volume boost, visual filters, and per-site configuration profiles.

**Core Tech Stack:**
- Manifest V3 (Chrome Extension API)
- Vanilla JavaScript (no frameworks)
- Web Audio API (for volume boost & audio processing)
- CSS filters + custom video manipulation
- chrome.storage.sync for per-site settings

## Architecture & Key Components

### Component Structure
```
/scripts/         → Content script & service worker
/ui/              → Popup interface & floating panel
/engine/          → Video control, WebAudio pipeline, filter engine
/styles/          → CSS for popup & injected UI
/service/         → Storage management & site profiles
/assets/icon/     → Extension icons
```

### Critical Files (when implementing)
- `manifest.json` - V3 permissions: activeTab, scripting, storage, host_permissions for "*://*/*"
- `contentScript.js` - DOM video detection, event listener cleanup, WebAudio node creation
- `background.js` / `service_worker.js` - Message passing, storage orchestration
- `popup.html/js/css` - Main control panel UI
- Floating panel - Draggable in-page video controller

## Development Workflows

### Setting Up Extension
1. Create all files in proper directory structure
2. Load unpacked extension from Chrome: `chrome://extensions/` → Enable Developer Mode → Load unpacked
3. Test on: YouTube (bypass 2x limit), Udemy (site-specific profiles), multi-video pages

### Key Development Patterns

#### Video Detection & Attachment
```javascript
// Use querySelectorAll for multiple videos
const videos = document.querySelectorAll("video");
// Attach playbackRate override + WebAudio context per video
// Clean up listeners on page unload to prevent memory leaks
```

#### WebAudio Pipeline Pattern
```javascript
// Create: MediaElementSource → GainNode → DynamicsCompressor → Destination
// Volume boost up to 10x (1000%) without distortion
// Must handle audio context state (suspended/running)
```

#### Site-Specific Storage
```javascript
// Key format: `settings_${hostname}` in chrome.storage.sync
// Store: speed, volumeBoost, brightness, contrast, saturation per domain
// Load on page load, apply to detected videos
```

### Testing Checklist (per PRD section 8)
- [ ] YouTube: 10x speed works, bypasses native 2x limit
- [ ] Udemy: Site-specific profile saves/loads correctly
- [ ] Multi-video pages: Correct video targeted by controls
- [ ] All keyboard shortcuts (S/D/B/V/L/K/Shift+R) function correctly
- [ ] Floating panel: draggable, closable, reopenable
- [ ] Performance: no memory leaks on page navigation, <3 simultaneous effects

## Project-Specific Conventions

### Performance Constraints (PRD section 6)
- **Content script must be lightweight** - defer heavy processing to service worker
- **Active video detection** - when multiple videos exist, process only the playing one
- **Effect limit** - maximum 3 simultaneous effects (e.g., brightness + speed + volume OK; + contrast would disable oldest)
- **10x speed cap** - enforced unless user explicitly overrides in settings

### Keyboard Shortcuts (PRD section 3.5)
```
S → Decrease speed    D → Increase speed
B → Bass boost        V → Volume boost toggle
L → Brightness up     K → Brightness down
Shift+R → Reset all settings
```
User-customizable via popup settings panel.

### Filter Implementation
Use CSS `filter` property for visual effects:
```javascript
videoElement.style.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
```
Gamma/exposure via additional custom shaders or WebGL (optional advanced feature).

## Security & Manifest V3 Compliance (PRD section 7)

- **No eval or unsafe code** - all dynamic operations via safe APIs
- **CSP-compliant** - inline scripts only where permitted by Manifest V3
- **No data collection** - zero telemetry, analytics, or user tracking
- **Sandboxed WebAudio** - pipeline isolated per video element
- **Local-only storage** - chrome.storage.sync for settings, no external servers

## Critical Integration Points

### Content Script ↔ Service Worker
```javascript
// Content → Service: Request saved settings for current domain
chrome.runtime.sendMessage({type: 'GET_SETTINGS', hostname: location.hostname});

// Service → Content: Broadcast updated settings
chrome.tabs.sendMessage(tabId, {type: 'APPLY_SETTINGS', settings: {...}});
```

### Popup ↔ Content Script
```javascript
// Popup queries active tab for video list
chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
  chrome.tabs.sendMessage(tabs[0].id, {type: 'GET_VIDEOS'});
});
```

### WebAudio Context Lifecycle
- Create AudioContext on first user gesture (Chrome autoplay policy)
- Reuse context across videos on same page
- Clean up nodes when video removed from DOM

## Feature Implementation Priorities (from PRD section 10)

**v1.0 MVP:**
- Speed control (0.1x - 10x with custom slider)
- Volume boost (100% - 1000% via WebAudio)
- Visual filters (brightness, contrast, saturation)
- Per-site settings storage
- Popup UI + keyboard shortcuts

**v1.1:**
- Bass/Treble EQ (BiquadFilterNode in WebAudio pipeline)
- Hotkey customization panel

**v2.0+:**
- Subtitle styling overrides
- Video bookmarking system
- A-B loop for language learners

## Common Pitfalls

1. **Playback rate bypass** - Some sites (Udemy, Coursera) override playbackRate via JavaScript. Solution: Use MutationObserver to reapply on changes.
2. **Multiple audio contexts** - Don't create new AudioContext per video. Reuse one context, create new source nodes.
3. **Filter syntax** - Ensure proper CSS filter string formatting. Missing units (%) breaks rendering.
4. **PiP mode** - Picture-in-Picture videos disconnect from AudioContext. Re-attach on `enterpictureinpicture` event.
5. **Memory leaks** - Always remove event listeners on page unload. Use WeakMap for video-to-controller mapping.

## Code Quality Standards

- **Modular architecture** - Separate concerns: detection, audio, filters, storage, UI
- **Extensive comments** - Document WebAudio chains, filter calculations, state management
- **Error handling** - Wrap WebAudio operations in try-catch (can fail on suspended context)
- **No external libraries** - Pure vanilla JS for minimal bundle size
- **Readable naming** - e.g., `applyPlaybackSpeed()`, `createWebAudioPipeline()`, `saveSettingsForDomain()`

### Expert-Level Development Approach

**Think like a 10-year veteran software engineer + cybersecurity expert:**
- **Always write secure and clean code** - Follow industry best practices for code quality and security
- **Zero credential leakage** - NEVER hardcode API keys, passwords, tokens, or any sensitive data in code
  - Use chrome.storage for user preferences only (non-sensitive data)
  - No authentication systems should expose credentials in client-side code
  - Review all code for accidental exposure of secrets before committing
- **Proactive error detection** - After writing any code:
  1. Check the Problems panel in VS Code for all errors and warnings
  2. Understand each error deeply before attempting fixes
  3. Never ignore linting warnings - they often indicate real issues
- **Methodical debugging approach** - When encountering errors:
  1. **DO NOT** recreate files from scratch as first response
  2. Analyze the error message thoroughly - understand root cause
  3. Identify the specific lines causing the issue
  4. Apply targeted fixes that address the root cause
  5. Verify the fix resolves the issue without introducing new problems
  6. Test related functionality to ensure no regressions

## When Adding New Features

1. Update manifest.json permissions if needed
2. Add UI controls to popup.html/css
3. Implement engine logic in appropriate /engine file
4. Update storage schema in /service
5. Add keyboard shortcut to contentScript event listener
6. Test across YouTube, Udemy, Vimeo, generic HTML5 videos
7. Verify no performance degradation (check DevTools Performance tab)

## Reference Key Files

- `prd.md` - Complete feature specifications with checkboxes
- `promt.md` - Original AI generation prompt with architecture rules
- `.github/instructions/codacy.instructions.md` - Code quality & security analysis rules (auto-run on edits)
