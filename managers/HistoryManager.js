/**
 * HistoryManager - Manages prompt history storage and navigation
 * 
 * Handles:
 * - History storage in sessionStorage
 * - Navigation (previous/next)
 * - Entry addition and deletion
 * - History size limits
 */
import { Logger } from '../utils/logger.js';

const HISTORY_STORAGE_KEY = 'lpv_prompt_history';
const MAX_HISTORY_SIZE = 50;

export class HistoryManager {
    constructor() {
        this.history = [];
        this.currentIndex = -1; // -1 means viewing latest (current)
        this._nextHistoryId = 1;
        this._persistenceWarning = false;
        
        // Load history from sessionStorage
        this._loadHistory();
    }
    
    /**
     * Add a prompt to history
     * @param {Object} data - Prompt data to add
     * @returns {Object} The history entry created
     */
    addEntry(data) {
        // Clone the data with history metadata
        let historyEntry;
        try {
            historyEntry = JSON.parse(JSON.stringify(data));
        } catch (e) {
            historyEntry = Object.assign({}, data);
        }
        
        const timestamp = new Date().toISOString();
        historyEntry.historyTimestamp = timestamp;
        historyEntry.historyId = this._nextHistoryId++;
        
        this.history.push(historyEntry);
        
        // Log with timestamp
        Logger.info('[History] Added entry #%d at %s (total: %d)', 
            historyEntry.historyId, 
            new Date(timestamp).toLocaleString(), 
            this.history.length
        );
        
        // Trim oldest entries if exceeded max size
        while (this.history.length > MAX_HISTORY_SIZE) {
            const removed = this.history.shift();
        }
        
        // Reset index to latest when new prompt arrives
        this.currentIndex = -1;
        
        // Persist to sessionStorage
        this._saveHistory();
        
        return historyEntry;
    }
    
    /**
     * Navigate to previous (older) history entry
     * @returns {boolean} Whether navigation was successful
     */
    navigatePrevious() {
        if (this.history.length === 0) {
            return false;
        }
        
        const maxIndex = this.history.length - 1;
        
        if (this.currentIndex === -1) {
            // Currently at latest, go to most recent history entry
            this.currentIndex = maxIndex;
            return true;
        } else if (this.currentIndex > 0) {
            // Go to older entry
            this.currentIndex--;
            return true;
        }
        
        return false; // Already at oldest
    }
    
    /**
     * Navigate to next (newer) history entry
     * @returns {boolean} Whether navigation was successful
     */
    navigateNext() {
        if (this.currentIndex === -1) {
            return false; // Already at latest
        }
        
        const maxIndex = this.history.length - 1;
        
        if (this.currentIndex < maxIndex) {
            this.currentIndex++;
            return true;
        } else {
            // At most recent history entry, go back to live view
            this.currentIndex = -1;
            return true;
        }
    }
    
    /**
     * Get the currently viewed history entry
     * @returns {Object|null}
     */
    getViewed() {
        if (this.currentIndex === -1) {
            return null; // Viewing latest (not history)
        }
        return this.history[this.currentIndex] || null;
    }
    
    /**
     * Check if currently viewing history (not latest)
     * @returns {boolean}
     */
    isViewingHistory() {
        return this.currentIndex !== -1;
    }
    
    /**
     * Get history navigation info
     * @returns {Object} { current, total, isViewingHistory, historyLength }
     */
    getInfo() {
        const total = this.history.length;
        let current;
        
        if (this.currentIndex === -1) {
            // Viewing latest (live)
            current = total + 1; // Position after all history
        } else {
            current = this.currentIndex + 1;
        }
        
        return {
            current,
            total: total + 1, // Include current in total
            isViewingHistory: this.currentIndex !== -1,
            historyLength: total
        };
    }
    
    /**
     * Delete the currently viewed history entry
     * @returns {boolean} Whether deletion was successful
     */
    deleteViewed() {
        if (this.currentIndex === -1) {
            return false; // Cannot delete current (not in history)
        }
        
        if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
            const deleted = this.history.splice(this.currentIndex, 1)[0];
            Logger.info('[History] Deleted entry #%d', deleted.historyId);
            
            // Move to next older item (or return to latest if none left)
            if (this.history.length === 0) {
                this.currentIndex = -1;
            } else if (this.currentIndex > 0) {
                this.currentIndex--;
            } else if (this.currentIndex >= this.history.length) {
                this.currentIndex = this.history.length - 1;
            }
            
            this._saveHistory();
            return true;
        }
        
        return false;
    }
    
    /**
     * Clear all history
     */
    clear() {
        this.history = [];
        this.currentIndex = -1;
        this._nextHistoryId = 1;
        try {
            sessionStorage.removeItem(HISTORY_STORAGE_KEY);
            Logger.info('[History] Cleared all entries');
        } catch (e) {
            Logger.warn('[History] Failed to clear history from sessionStorage:', e);
        }
    }
    
    /**
     * Return to viewing the latest prompt
     */
    goToLatest() {
        if (this.currentIndex !== -1) {
            this.currentIndex = -1;
        }
    }
    
    /**
     * Get all history entries
     * @returns {Array}
     */
    getAll() {
        return this.history;
    }

    /**
     * Get a history entry relative to the current index
     * @param {number} offset - Offset from currentIndex (e.g., -1 for previous)
     * @returns {Object|null}
     */
    getRelative(offset) {
        if (this.currentIndex === -1) {
            return null;
        }

        const targetIndex = this.currentIndex + offset;
        if (targetIndex < 0 || targetIndex >= this.history.length) {
            return null;
        }

        return this.history[targetIndex];
    }

    /**
     * Get the zero-based index of the currently viewed history entry
     * @returns {number} -1 when not viewing history
     */
    getCurrentIndex() {
        return this.currentIndex;
    }
    
    /**
     * Check if persistence failed
     * @returns {boolean}
     */
    hasPersistenceWarning() {
        return this._persistenceWarning;
    }
    
    /**
     * Load history from sessionStorage
     * @private
     */
    _loadHistory() {
        try {
            const saved = sessionStorage.getItem(HISTORY_STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    this.history = parsed;
                    // Update nextHistoryId based on existing entries
                    const maxId = this.history.reduce((max, entry) => 
                        Math.max(max, entry.historyId || 0), 0);
                    this._nextHistoryId = maxId + 1;
                }
            }
        } catch (e) {
            Logger.warn('[History] Failed to load history from sessionStorage:', e);
            this.history = [];
        }
    }
    
    /**
     * Save history to sessionStorage
     * @private
     */
    _saveHistory() {
        try {
            sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(this.history));
            this._persistenceWarning = false;
        } catch (e) {
            Logger.warn('[History] Failed to save history to sessionStorage:', e);
            this._persistenceWarning = true;
        }
    }
}
