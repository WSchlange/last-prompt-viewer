/**
 * Last Prompt Viewer Extension for SillyTavern
 * Modular version with separated concerns
 */

import { Logger } from './utils/logger.js';
import { PromptDataStore } from './core/PromptDataStore.js';
import { EventManager } from './managers/EventManager.js';
import { UIManager } from './managers/UIManager.js';

(async () => {
    // Get SillyTavern context
    const context = SillyTavern?.getContext();
    
    if (!context) {
        console.error('[Last Prompt Viewer] SillyTavern context not available');
        return;
    }
    
    const { eventSource, event_types } = context;
    
    if (!eventSource || !event_types) {
        console.error('[Last Prompt Viewer] Required SillyTavern globals not found');
        return;
    }

    // Initialize extension
    Logger.info("Initializing extension...");
    // Cleanup persisted state on refresh: clear history and transient storage
    try {
        // Session history key used by HistoryManager
        sessionStorage.removeItem('lpv_prompt_history');
        // Drawer states and world states
        localStorage.removeItem('lpv_drawer_states');
        localStorage.removeItem('lpv_world_states');
        localStorage.removeItem('lpv_worlds_collapsed');
        localStorage.removeItem('lpv_diff_collapsed');
    } catch (e) {
        Logger.warn('Failed to clear persisted extension state on startup', e);
    }
    
    // Create core instances
    const promptStore = new PromptDataStore();
    const uiManager = new UIManager(promptStore);
    const eventManager = new EventManager(eventSource, event_types, promptStore);
    
    // Set up UI update callback
    eventManager.onUpdate(() => {
        uiManager.updatePanel();
    });
    
    // Initialize UI and events
    uiManager.createPanel();
    eventManager.registerListeners();
    
    Logger.info("Extension initialized successfully.");
})();
