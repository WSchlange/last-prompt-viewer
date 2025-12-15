/**
 * Manages prompt data state with history support
 */
import { Logger } from '../utils/logger.js';
import { HistoryManager } from '../managers/HistoryManager.js';

export class PromptDataStore {
    constructor() {
        this.currentPrompt = null;
        this.previousPrompt = null;
        this.worldInfoData = null;
        
        // History feature - delegated to HistoryManager
        this.historyManager = new HistoryManager();
    }
    
    /**
     * Update the current prompt data
     * @param {Object} data - Prompt data
     * @param {boolean} isWorldInfoOnly - Whether this is a world_info_only update
     */
    update(data, isWorldInfoOnly = false) {
        // keep previous for diffs (deep-clone to freeze state)
        if (this.currentPrompt) {
            try {
                this.previousPrompt = JSON.parse(JSON.stringify(this.currentPrompt));
            } catch (e) {
                // Fallback to shallow copy
                this.previousPrompt = Object.assign({}, this.currentPrompt);
            }
        } else {
            this.previousPrompt = null;
        }

        // Preserve existing worldInfo if it exists and new data doesn't have it
        const existingWorldInfo = this.currentPrompt?.metadata?.worldInfo;
        const existingWorldInfoCount = this.currentPrompt?.metadata?.worldInfoCount;

        this.currentPrompt = data;

        // Restore worldInfo if it was lost during update (use deep clone)
        if (existingWorldInfo && !this.currentPrompt.metadata?.worldInfo) {
            if (!this.currentPrompt.metadata) {
                this.currentPrompt.metadata = {};
            }
            try {
                this.currentPrompt.metadata.worldInfo = JSON.parse(JSON.stringify(existingWorldInfo));
            } catch (e) {
                this.currentPrompt.metadata.worldInfo = Array.isArray(existingWorldInfo) ? existingWorldInfo.slice() : existingWorldInfo;
            }
            this.currentPrompt.metadata.worldInfoCount = existingWorldInfoCount;
        }
        
        // Add to history only if not a world_info_only update
        if (!isWorldInfoOnly && data.type !== 'world_info_only') {
            this.historyManager.addEntry(data);
        }
    }
    
    /**
     * Navigate to previous (older) history entry
     * @returns {boolean} Whether navigation was successful
     */
    navigatePrevious() {
        return this.historyManager.navigatePrevious();
    }
    
    /**
     * Navigate to next (newer) history entry
     * @returns {boolean} Whether navigation was successful
     */
    navigateNext() {
        return this.historyManager.navigateNext();
    }
    
    /**
     * Get the currently viewed prompt (history entry or current)
     * @returns {Object|null}
     */
    getViewed() {
        const historyEntry = this.historyManager.getViewed();
        if (historyEntry) {
            return historyEntry;
        }
        return this.currentPrompt;
    }
    
    /**
     * Check if currently viewing history (not latest)
     * @returns {boolean}
     */
    isViewingHistory() {
        return this.historyManager.isViewingHistory();
    }
    
    /**
     * Get history navigation info
     * @returns {Object} { current, total, isViewingHistory }
     */
    getHistoryInfo() {
        const info = this.historyManager.getInfo();
        // Adjust total to include current prompt if it exists
        if (this.currentPrompt) {
            return info;
        } else {
            return {
                ...info,
                total: info.historyLength
            };
        }
    }

    /**
     * Get a history entry relative to the currently viewed one
     * Only valid when viewing history
     * @param {number} offset - Offset from current history index
     * @returns {Object|null}
     */
    getHistoryNeighbor(offset) {
        return this.historyManager.getRelative(offset);
    }

    /**
     * Get zero-based index of currently viewed history entry
     * @returns {number} -1 when not viewing history
     */
    getHistoryViewingIndex() {
        return this.historyManager.getCurrentIndex();
    }
    
    /**
     * Delete the currently viewed history entry
     * @returns {boolean} Whether deletion was successful
     */
    deleteViewed() {
        if (this.historyManager.isViewingHistory()) {
            // Delete history entry
            return this.historyManager.deleteViewed();
        } else {
            // Viewing current prompt, clear it
            this.currentPrompt = null;
            this.previousPrompt = null;
            return true;
        }
    }
    
    /**
     * Clear all history
     */
    clearHistory() {
        this.historyManager.clear();
    }
    
    /**
     * Return to viewing the latest prompt
     */
    goToLatest() {
        this.historyManager.goToLatest();
    }
    
    /**
     * Check if persistence failed
     * @returns {boolean}
     */
    hasPersistenceWarning() {
        return this.historyManager.hasPersistenceWarning();
    }
    
    /**
     * Update World Info data
     * @param {Array} worldInfo - World Info entries
     * @param {number} count - Number of entries
     */
    updateWorldInfo(worldInfo, count) {
        if (!this.currentPrompt) {
            // Create a minimal prompt if none exists yet
            this.currentPrompt = {
                type: 'world_info_only',
                timestamp: new Date().toISOString(),
                metadata: {}
            };
        }
        
        if (!this.currentPrompt.metadata) {
            this.currentPrompt.metadata = {};
        }

        // Store a deep-cloned copy of worldInfo to avoid external mutation
        try {
            this.currentPrompt.metadata.worldInfo = JSON.parse(JSON.stringify(worldInfo));
        } catch (e) {
            this.currentPrompt.metadata.worldInfo = Array.isArray(worldInfo) ? worldInfo.slice() : worldInfo;
        }
        this.currentPrompt.metadata.worldInfoCount = count;

        // Record world-info-only updates in history as requested
        try {
            this.historyManager.addEntry(this.currentPrompt);
        } catch (e) {
            Logger.warn('[PromptDataStore] Failed to record world info update in history', e);
        }
    }
    
    /**
     * Get current prompt data
     * @returns {Object|null} Current prompt data
     */
    getCurrent() {
        return this.currentPrompt;
    }

    /**
     * Return the prompt object saved prior to the most recent update
     * @returns {Object|null}
     */
    getPrevious() {
        return this.previousPrompt;
    }
    
    /**
     * Clear all data
     */
    clear() {
        this.currentPrompt = null;
        this.previousPrompt = null;
        this.worldInfoData = null;
        this.clearHistory();
    }
}
