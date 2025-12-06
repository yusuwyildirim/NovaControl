# Privacy Policy for NovaControl

**Last Updated:** December 6, 2025

## Overview

NovaControl is committed to protecting your privacy. This extension is designed with privacy as a core principle - we collect **zero data** and operate entirely locally on your device.

---

## Data Collection

**NovaControl does NOT collect, store, or transmit any of the following:**

- ❌ Personal information (name, email, etc.)
- ❌ Browsing history
- ❌ Video watching habits
- ❌ Search queries
- ❌ IP addresses
- ❌ Cookies or tracking identifiers
- ❌ Analytics or telemetry data
- ❌ Usage statistics
- ❌ Crash reports

**Zero telemetry. Zero tracking. Zero data collection. Period.**

---

## How NovaControl Works

### Local Processing Only
All video control operations happen **entirely on your device**:
- Video speed adjustments
- Volume boost (WebAudio processing)
- Visual filter rendering
- Settings storage

**No data ever leaves your browser.**

### Storage (chrome.storage.sync)
NovaControl uses Chrome's built-in `chrome.storage.sync` API to save:
- Your speed/volume/filter preferences
- Site-specific profiles
- Keyboard shortcut customizations
- Theme preferences

**This data:**
- ✅ Stays within your Chrome browser
- ✅ Syncs across your devices via your Google account (if Chrome sync enabled)
- ✅ Is never accessible to us or any third party
- ✅ Can be deleted anytime via extension settings

---

## Permissions Explained

NovaControl requests the following Chrome permissions:

### `activeTab`
**Purpose:** Access the currently active tab to detect and control HTML5 videos.  
**What it does:** Allows NovaControl to see video elements on the page you're viewing.  
**What it does NOT do:** Cannot access tabs you're not actively viewing.

### `scripting`
**Purpose:** Inject content scripts into web pages to control video elements.  
**What it does:** Adds JavaScript to manipulate playback speed, audio, and filters.  
**What it does NOT do:** Cannot execute arbitrary code or access sensitive page data.

### `storage`
**Purpose:** Save your preferences and site profiles.  
**What it does:** Stores settings locally using Chrome's secure storage API.  
**What it does NOT do:** Cannot access other extensions' data or your browser history.

### `host_permissions: <all_urls>`
**Purpose:** Work on all websites that have HTML5 videos.  
**What it does:** Allows NovaControl to function on YouTube, Vimeo, Udemy, etc.  
**What it does NOT do:** We do NOT access or modify non-video content (text, forms, passwords, etc.)

---

## Third-Party Services

**NovaControl does NOT use any third-party services:**

- ❌ No analytics platforms (Google Analytics, Mixpanel, etc.)
- ❌ No advertising networks
- ❌ No external APIs
- ❌ No content delivery networks (CDNs)
- ❌ No telemetry services
- ❌ No crash reporting tools

**The extension is 100% self-contained.**

---

## Security

### No Remote Code
- NovaControl does **not** load code from external servers
- All extension code is included in the installation package
- No `eval()` or `new Function()` usage (per Manifest V3 standards)

### Content Security Policy
- Strict CSP: `script-src 'self'; object-src 'self'`
- No inline scripts
- No external resources

### Open Source
- Full source code available on GitHub: [NovaControl Repository](https://github.com/yusuwyildirim/NovaControl)
- Anyone can audit the code
- Community-driven security reviews

---

## Children's Privacy

NovaControl does not collect any data, including from children under 13. The extension is safe for all ages.

---

## Changes to This Policy

If we ever change this privacy policy, we will:
1. Update the "Last Updated" date at the top
2. Notify users via extension update notes
3. Post changes to our GitHub repository

**Current Promise:** We will NEVER introduce data collection or tracking.

---

## Your Rights

You have complete control over your data:

### View Your Data
```javascript
// Run in browser console (F12)
chrome.storage.sync.get(null, (data) => {
  console.log(data);
});
```

### Delete Your Data
1. Right-click NovaControl icon → **Options**
2. Click **Clear All Storage**
3. Or manually: `chrome.storage.sync.clear()`

### Export Your Data
Use the **Export All Data** button in NovaControl settings to download your profiles as JSON.

---

## Contact

Questions about privacy? Contact us:

- **GitHub Issues:** [NovaControl Issues](https://github.com/yusuwyildirim/NovaControl/issues)
- **Email:** (Add your email if you want, optional)
- **GitHub Profile:** [@yusuwyildirim](https://github.com/yusuwyildirim)

We typically respond within 24-48 hours.

---

## Legal Compliance

NovaControl complies with:
- ✅ **GDPR** (EU General Data Protection Regulation)
- ✅ **CCPA** (California Consumer Privacy Act)
- ✅ **COPPA** (Children's Online Privacy Protection Act)
- ✅ **Chrome Web Store Developer Program Policies**

**How?** By simply not collecting any data at all.

---

## Transparency Report

**Data Requests Received:** 0  
**Data Shared with Third Parties:** 0  
**Government Requests:** 0  

*We cannot share data we don't have.*

---

## Consent

By installing and using NovaControl, you agree to this privacy policy. Since we don't collect data, there's no "consent to data collection" - you're simply agreeing that we **won't** collect your data.

---

## Summary (TL;DR)

✅ **Zero data collection**  
✅ **Zero tracking**  
✅ **Zero analytics**  
✅ **All local processing**  
✅ **Open source**  
✅ **No external servers**  
✅ **No third-party services**  
✅ **Full transparency**

**Your privacy is not negotiable.**

---

<div align="center">

**NovaControl - Privacy-First Video Control**

Made with ❤️ by [Yusuf Yıldırım](https://github.com/yusuwyildirim)

</div>
