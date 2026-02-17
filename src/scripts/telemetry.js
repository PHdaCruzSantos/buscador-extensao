/**
 * Telemetry System v1.0
 * Handles logging and "learning" which strategies work best for each site.
 */

class TelemetrySystem {
    constructor(source) {
        this.source = source || 'unknown';
        this.domain = window.location.hostname;
        // In-memory cache for performance
        this.profileCache = null; 
    }

    /**
     * Log an event to storage for debugging/analysis
     * @param {string} level 'info', 'warn', 'error', 'success'
     * @param {string} message Description of the event
     * @param {object} metadata Additional data
     */
    async log(level, message, metadata = {}) {
        const entry = {
            timestamp: Date.now(),
            domain: this.domain,
            source: this.source,
            level,
            message,
            metadata
        };

        console.log(`[Telemetry:${this.source}] ${message}`, metadata);

        try {
            // Get current logs
            const data = await chrome.storage.local.get(['telemetryLogs']);
            const logs = data.telemetryLogs || [];
            
            // Add new log, keep only last 1000
            logs.push(entry);
            if (logs.length > 1000) logs.shift();
            
            // Save back
            await chrome.storage.local.set({ telemetryLogs: logs });
        } catch (e) {
            console.error("Failed to save telemetry log:", e);
        }
    }

    /**
     * Learn a successful configuration for this site
     * @param {string} type 'search_selector' | 'scraping_strategy'
     * @param {string} value The successful selector or strategy name
     */
    async learn(type, value) {
        try {
            const profile = await this.getSiteProfile();
            
            if (!profile.knowledge) profile.knowledge = {};
            
            // Increment weight for this value
            const currentWeight = profile.knowledge[type + '_' + value] || 0;
            profile.knowledge[type + '_' + value] = currentWeight + 1;
            
            // Set as preferred if weight is high enough (simple logic for now: last win wins)
            profile.preferences = profile.preferences || {};
            profile.preferences[type] = value;
            
            profile.lastSuccess = Date.now();
            
            await this.saveSiteProfile(profile);
            this.log('success', `Learned preference for ${type}: ${value}`);
        } catch (e) {
            console.error("Failed to learn:", e);
        }
    }

    /**
     * Get the learned profile for the current site
     */
    async getSiteProfile() {
        if (this.profileCache) return this.profileCache;

        return new Promise(resolve => {
            chrome.storage.local.get(['searchProfiles'], (data) => {
                const profiles = data.searchProfiles || {};
                this.profileCache = profiles[this.domain] || { domain: this.domain };
                resolve(this.profileCache);
            });
        });
    }

    /**
     * Save the updated profile
     */
    async saveSiteProfile(profile) {
        return new Promise(resolve => {
            chrome.storage.local.get(['searchProfiles'], (data) => {
                const profiles = data.searchProfiles || {};
                profiles[this.domain] = profile;
                this.profileCache = profile;
                
                chrome.storage.local.set({ searchProfiles: profiles }, resolve);
            });
        });
    }

    /**
     * clear logs for this domain
     */
    async clearLogs() {
        // Implementation for clearing specifically this domain logs if needed
    }
}

// Attach to window so other scripts can use it
window.TelemetrySystem = TelemetrySystem;
console.log("📡 Telemetry System initialized");
