/**
 * DrawerStateManager - Manages open/close state of all drawers
 * 
 * Persists state to localStorage and provides consistent state management
 * across prompt updates. Drawers are closed by default unless user opens them.
 */
import { Logger } from './logger.js';

const STORAGE_KEY = 'lpv_drawer_states';

const PERSISTENT_KEYS = new Set(['full-prompt', 'prompt-diff', 'worlds-lorebooks']);

export class DrawerStateManager {
    constructor() {
        this.states = this._loadStates();
    }

    /**
     * Get the state for a drawer by key
     * @param {string} key - Drawer identifier (stable across updates)
     * @param {boolean} defaultState - Default state if not found (default: false = closed)
     * @returns {boolean} Whether drawer should be open
     */
    getState(key, defaultState = false) {
        return this.states[key] !== undefined ? this.states[key] : defaultState;
    }

    /**
     * Set the state for a drawer
     * @param {string} key - Drawer identifier
     * @param {boolean} isOpen - Whether drawer is open
     */
    setState(key, isOpen) {
        if (!PERSISTENT_KEYS.has(key)) {
            return;
        }

        this.states[key] = isOpen;
        this._saveStates();
    }

    /**
     * Load states from localStorage
     * @private
     */
    _loadStates() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                return parsed;
            }
        } catch (e) {
            Logger.warn('[DrawerState] Failed to load states:', e);
        }
        return {};
    }

    /**
     * Save states to localStorage
     * @private
     */
    _saveStates() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.states));
        } catch (e) {
            Logger.warn('[DrawerState] Failed to save states:', e);
        }
    }

    /**
     * Clear all saved drawer states
     */
    clearAll() {
        this.states = {};
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            Logger.warn('[DrawerState] Failed to clear states:', e);
        }
        Logger.info('[DrawerState] Cleared all states');
    }

    /**
     * Attach toggle listener to a drawer
     * @param {HTMLElement} drawer - The details element
     * @param {string} key - Drawer identifier
     */
    attachListener(drawer, key) {
        if (!drawer || drawer.dataset.lpvDrawerKey) {
            return; // Already attached
        }

        // Only persist for allowed keys; still mark to avoid double binding
        drawer.dataset.lpvDrawerKey = key;
        if (!PERSISTENT_KEYS.has(key)) {
            return;
        }

        drawer.addEventListener('toggle', (e) => {
            this.setState(key, e.target.open);
        });
    }

    /**
     * Apply saved states to all drawers in a container
     * @param {HTMLElement} container - Container with drawer elements
     * @param {boolean} isViewingHistory - Whether currently viewing history
     */
    applyStates(container, isViewingHistory = false) {
        const drawers = container.querySelectorAll('details[data-drawer-key]');
        drawers.forEach(drawer => {
            const key = drawer.dataset.drawerKey;
            const isPersistent = PERSISTENT_KEYS.has(key);

            // Default: everything closed unless explicitly persisted
            let shouldOpen = false;

            if (isPersistent) {
                // Respect saved state in both modes
                shouldOpen = this.getState(key, false);
            }

            // When viewing history, non-persistent drawers must remain closed
            drawer.open = isViewingHistory && !isPersistent ? false : shouldOpen;

            this.attachListener(drawer, key);
        });
    }

    /**
     * Generate a stable key from a drawer title
     * Removes dynamic parts like counts, timestamps
     * @param {string} title - Drawer title
     * @returns {string} Stable key
     */
    static normalizeKey(title) {
        // Remove everything in parentheses (counts, etc)
        return title.replace(/\s*\([^)]*\)/g, '').trim();
    }
}
