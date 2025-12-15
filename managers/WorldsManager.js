/**
 * WorldsManager - Independent module for rendering World Info entries
 *
 * Renders a collapsible drawer named "🌍 Worlds/Lorebooks" that groups
 * entries by their `world` property and displays each entry's comment
 * and content. Works independently from other drawers and persists
 * collapse state to localStorage.
 */
import { Logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/html.js';

export class WorldsManager {
    constructor() {
        this.isCollapsed = this._loadCollapseState();
        this._lastDataHash = null;
        this._cachedHtml = null;
        this.worldStates = this._loadWorldStates();
    }

    /**
     * Render the worlds section HTML for the UI
     * @param {Object} promptData - Current prompt data (may contain metadata.worldInfo)
     * @returns {string} HTML string
     */
    renderWorldsSection(promptData, previousPrompt = null) {
        const worldInfo = promptData?.metadata?.worldInfo || [];
        const count = Array.isArray(worldInfo) ? worldInfo.length : 0;

        // placeholder when nothing available
        if (!Array.isArray(worldInfo) || worldInfo.length === 0) {
            return this._renderPlaceholder('No World Info entries available. Activate World Info to populate this section.');
        }

        // simple cache based on JSON
        const hash = this._hash(JSON.stringify(worldInfo));
        if (hash === this._lastDataHash && this._cachedHtml) {
            return this._wrapDetails(this._cachedHtml, count);
        }

        // Build a set of previous uids/hashes for detection of "new" entries
        const prevSet = new Set();
        const prevWorlds = new Set();
        try {
            const prevEntries = previousPrompt?.metadata?.worldInfo || [];
            for (const e of prevEntries) {
                if (e && typeof e === 'object') {
                    // Track previous worlds
                    prevWorlds.add((e.world || 'Unknown').toLowerCase());
                    // Track previous entries
                    if (e.uid !== undefined && e.uid !== null) prevSet.add(String(e.uid));
                    else prevSet.add(this._hash((e.world || '') + '|' + (e.comment || '') + '|' + (e.content || '')));
                }
            }
        } catch (e) {
            Logger.warn('[WorldsManager] failed to build prevSet', e);
        }

        // Group by world
        const groups = {};
        for (const entry of worldInfo) {
            const world = entry.world || 'Unknown';
            if (!groups[world]) groups[world] = [];
            // detect new entry
            const identity = (entry.uid !== undefined && entry.uid !== null) ? String(entry.uid) : this._hash((entry.world || '') + '|' + (entry.comment || '') + '|' + (entry.content || ''));
            const isNewEntry = !prevSet.has(identity);
            groups[world].push(Object.assign({}, entry, { _lpv_isNew: isNewEntry, _lpv_identity: identity }));
        }
        
        // Detect new worlds
        const worldIsNew = {};
        for (const world of Object.keys(groups)) {
            worldIsNew[world] = !prevWorlds.has(world.toLowerCase());
        }

        // Build HTML (sort worlds alphabetically, case-insensitive)
        let inner = '';
        const sortedWorlds = Object.keys(groups).sort((a,b) => a.toLowerCase().localeCompare(b.toLowerCase()));
        sortedWorlds.forEach(world => {
            const isWorldNew = worldIsNew[world];
            const worldKey = this._sanitizeKey(world);
            const worldOpen = this.worldStates[worldKey] !== false; // Default open
            
            inner += `<details class="lpv-world-group" data-world-key="${escapeHtml(worldKey)}" ${worldOpen ? 'open' : ''}>`;
            inner += `<summary class="lpv-world-title">${escapeHtml(world)}${isWorldNew ? ' <span class="lpv-new-flag">*new*</span>' : ''}</summary>`;
            inner += `<div class="lpv-world-entries">`;

            // Sort entries by comment (world info name)
            const sortedEntries = groups[world].sort((a, b) => {
                const commentA = (a.comment || '').toLowerCase();
                const commentB = (b.comment || '').toLowerCase();
                return commentA.localeCompare(commentB);
            });

            sortedEntries.forEach((value) => {
                const comment = value.comment || 'Unnamed Entry';
                const content = value.content || '';
                const isNew = !!value._lpv_isNew;
                const entryKey = this._sanitizeKey(worldKey + '_' + comment);
                const entryOpen = this.worldStates[entryKey] !== false; // Default open

                // Each entry is also a drawer
                inner += `<details class="lpv-world-entry" data-world-key="${escapeHtml(entryKey)}" ${entryOpen ? 'open' : ''}>`;  
                inner += `<summary class="lpv-world-comment">${escapeHtml(comment)}${isNew ? ' <span class="lpv-new-flag">*new*</span>' : ''}</summary>`;
                inner += `<div class="lpv-world-entry-content">`;
                // Preserve original formatting but escape HTML
                inner += `<pre class="lpv-world-content">${escapeHtml(content)}</pre>`;
                inner += `</div></details>`;
            }); // end sortedEntries.forEach
            
            inner += `</div></details>`; // close lpv-world-entries and lpv-world-group
        }); // end sortedWorlds.forEach

        // Cache results for next render
        this._lastDataHash = hash;
        this._cachedHtml = inner;

        return this._wrapDetails(inner, count);
    }

    /**
     * Wrap inner HTML in a details block with persistence attribute
     * @private
     */
    _wrapDetails(innerHtml, count) {
        const openAttr = this.isCollapsed ? '' : 'open';
        return `
            <details class="lpv-worlds-section" ${openAttr} data-drawer-key="worlds-lorebooks" data-lpv-worlds>
                <summary class="lpv-worlds-summary">🌍 Worlds/Lorebooks (${count})</summary>
                <div class="lpv-worlds-content">${innerHtml}</div>
            </details>
        `;
    }

    /**
     * Render a placeholder message
     * @private
     */
    _renderPlaceholder(message) {
        return `
            <details class="lpv-worlds-section" data-drawer-key="worlds-lorebooks" data-lpv-worlds>
                <summary class="lpv-worlds-summary">🌍 Worlds/Lorebooks</summary>
                <div class="lpv-worlds-content lpv-worlds-placeholder">${escapeHtml(message)}</div>
            </details>
        `;
    }

    /**
     * Simple hash helper
     * @private
     */
    _hash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + ch;
            hash = hash & hash;
        }
        return String(hash);
    }

    /**
     * Load collapse state from localStorage
     * @private
     */
    _loadCollapseState() {
        try {
            const state = localStorage.getItem('lpv_worlds_collapsed');
            return state === null ? true : state === 'true';
        } catch (e) {
            return true;
        }
    }

    /**
     * Save collapse state to localStorage
     */
    saveCollapseState(collapsed) {
        this.isCollapsed = collapsed;
        try {
            localStorage.setItem('lpv_worlds_collapsed', String(collapsed));
        } catch (e) {
            Logger.warn('WorldsManager: could not save collapse state', e);
        }
    }

    /**
     * Attach toggle listener to persist collapse state
     * @param {HTMLElement} panel
     */
    attachCollapseListener(panel) {
        const sec = panel.querySelector('[data-lpv-worlds]');
        if (sec) {
            sec.addEventListener('toggle', (e) => {
                this.saveCollapseState(!e.target.open);
            });
        }
        
        // Attach listeners for individual world groups AND entries
        const allWorldDrawers = panel.querySelectorAll('[data-world-key]');
        allWorldDrawers.forEach(drawer => {
            drawer.addEventListener('toggle', (e) => {
                const key = e.target.dataset.worldKey;
                if (key) {
                    this.worldStates[key] = e.target.open;
                    this._saveWorldStates();
                }
            });
        });
    }
    
    /**
     * Sanitize world name for use as storage key
     * @private
     */
    _sanitizeKey(worldName) {
        return worldName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    }
    
    /**
     * Load individual world states from localStorage
     * @private
     */
    _loadWorldStates() {
        try {
            const states = localStorage.getItem('lpv_world_states');
            return states ? JSON.parse(states) : {};
        } catch (e) {
            return {};
        }
    }
    
    /**
     * Save individual world states to localStorage
     * @private
     */
    _saveWorldStates() {
        try {
            localStorage.setItem('lpv_world_states', JSON.stringify(this.worldStates));
        } catch (e) {
            Logger.warn('WorldsManager: could not save world states', e);
        }
    }
}
