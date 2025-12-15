/**
 * Manages SillyTavern event listeners
 */
import { Logger } from '../utils/logger.js';
import { PROMPT_TYPES } from '../core/constants.js';

export class EventManager {
    constructor(eventSource, eventTypes, promptStore) {
        this.eventSource = eventSource;
        this.eventTypes = eventTypes;
        this.promptStore = promptStore;
        this.updateCallback = null;
        
        // Track last update timestamp to prevent duplicates
        this._lastUpdateTimestamp = null;
        this._lastUpdateType = null;
        this._duplicateWindowMs = 100; // 100ms window to detect duplicates
    }
    
    /**
     * Set callback to be called when prompt updates
     * @param {Function} callback - Update callback function
     */
    onUpdate(callback) {
        this.updateCallback = callback;
    }
    
    /**
     * Register all event listeners
     */
    registerListeners() {
        this._listenChatCompletion();
        this._listenTextCompletion();
        this._listenWorldInfo();
        this._listenMessageSent();
        this._listenChatChanged();
        this._listenGenerationEvents();
        
        Logger.info("Event listeners registered successfully");
    }
    
    /**
     * Listen to chat completion prompts
     * @private
     */
    _listenChatCompletion() {
        this.eventSource.on(this.eventTypes.CHAT_COMPLETION_PROMPT_READY, (eventData) => {
            if (eventData.dryRun) {
                return;
            }
            
            // Check for duplicate within time window
            const now = Date.now();
            if (this._isDuplicate('CHAT_COMPLETION', now)) {
                return;
            }
            
            const promptData = {
                type: PROMPT_TYPES.CHAT_COMPLETION,
                chat: eventData.chat || [],
                timestamp: new Date().toISOString(),
                metadata: eventData
            };
            
            Logger.info('[Event] Processing CHAT_COMPLETION prompt (%d messages)', promptData.chat.length);
            this.promptStore.update(promptData);
            
            if (this.updateCallback) {
                this.updateCallback();
            }
        });
    }
    
    /**
     * Listen to text completion prompts
     * @private
     */
    _listenTextCompletion() {
        this.eventSource.on(this.eventTypes.GENERATE_AFTER_COMBINE_PROMPTS, (eventData) => {
            if (eventData.dryRun) {
                return;
            }
            
            // Check for duplicate within time window
            const now = Date.now();
            if (this._isDuplicate('TEXT_COMPLETION', now)) {
                return;
            }
            
            const promptData = {
                type: PROMPT_TYPES.TEXT_COMPLETION,
                prompt: eventData.prompt || '',
                timestamp: new Date().toISOString(),
                metadata: eventData
            };
            
            Logger.info('[Event] Processing TEXT_COMPLETION prompt (%d chars)', promptData.prompt.length);
            this.promptStore.update(promptData);
            
            if (this.updateCallback) {
                this.updateCallback();
            }
        });
    }
    
    /**
     * Listen to World Info activation
     * @private
     */
    _listenWorldInfo() {
        this.eventSource.on(this.eventTypes.WORLD_INFO_ACTIVATED, (eventData) => {
            // eventData IS the array of entries, not an object with .entries property
            const entries = Array.isArray(eventData) ? eventData : [];
            
            Logger.info('[Event] World Info activated with %d entries', entries.length);
            this.promptStore.updateWorldInfo(entries, entries.length);
            
            if (this.updateCallback) {
                this.updateCallback();
            }
        });
    }
    
    /**
     * Listen to message sent event
     * @private
     */
    _listenMessageSent() {
        this.eventSource.on(this.eventTypes.MESSAGE_SENT, () => {
            // Event tracked for potential future use
        });
    }

    /**
     * Listen to CHAT_CHANGED events (chat selection changed)
     * @private
     */
    _listenChatChanged() {
        if (!this.eventTypes.CHAT_CHANGED) return;

        this.eventSource.on(this.eventTypes.CHAT_CHANGED, () => {
            // When chat changes, refresh the panel
            if (this.updateCallback) {
                try {
                    this.updateCallback();
                } catch (e) {
                    Logger.error('Error calling update callback on CHAT_CHANGED:', e);
                }
            }
        });
    }
    
    /**
     * Listen to generation-related events
     * @private
     */
    _listenGenerationEvents() {
        // Generation events tracked for potential future use
        // (e.g., showing generation status in UI)
    }
    
    /**
     * Check if this is a duplicate event within the time window
     * @private
     * @param {string} eventType - Type of event
     * @param {number} timestamp - Current timestamp
     * @returns {boolean} True if duplicate
     */
    _isDuplicate(eventType, timestamp) {
        if (this._lastUpdateType === eventType && 
            this._lastUpdateTimestamp && 
            (timestamp - this._lastUpdateTimestamp) < this._duplicateWindowMs) {
            return true;
        }
        
        // Update tracking
        this._lastUpdateType = eventType;
        this._lastUpdateTimestamp = timestamp;
        return false;
    }
}
