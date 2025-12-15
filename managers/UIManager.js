/**
 * Manages UI rendering and interactions
 */
import { Logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/html.js';
import { PANEL_ID, PROMPT_TYPES } from '../core/constants.js';
import { ChatCompletionParser } from '../parsers/ChatCompletionParser.js';
import { TextCompletionParser } from '../parsers/TextCompletionParser.js';
import { DiffManager } from './DiffManager.js';
import { WorldsManager } from './WorldsManager.js';
import { DrawerStateManager } from '../utils/DrawerStateManager.js';

export class UIManager {
    constructor(promptStore) {
        this.promptStore = promptStore;
        this.chatParser = new ChatCompletionParser();
        this.textParser = new TextCompletionParser();
        this.diffManager = new DiffManager();
        this.worldsManager = new WorldsManager();
        this.drawerStateManager = new DrawerStateManager();
        this.isPinned = false;
    }
    
    /**
     * Create and inject the panel into the DOM
     */
    createPanel() {
        if (document.getElementById(PANEL_ID)) {
            return;
        }

        const creatorsNotes = document.getElementById("spoiler_free_desc");
        
        if (creatorsNotes) {
            const panel = document.createElement("div");
            panel.id = PANEL_ID;
            panel.className = "inline-drawer flex-container flexFlowColumn flexNoGap";
            
            creatorsNotes.insertAdjacentElement("afterend", panel);
            this._renderPanelContent(panel);
        } else {
            const panel = document.createElement("div");
            panel.id = PANEL_ID;
            document.body.appendChild(panel);
            this._renderPanelContent(panel);
        }
        
        // Also create panel for group chat
        this._createGroupChatPanel();
        
        // Initialize panel content on first creation
        this.updatePanel();
    }
    
    /**
     * Create and inject the panel into the group chat view
     * @private
     */
    _createGroupChatPanel() {
        const GROUP_PANEL_ID = 'last_prompt_panel_group';
        
        // Check if already exists
        if (document.getElementById(GROUP_PANEL_ID)) {
            return;
        }
        
        // Find the group chat area
        const groupCurrentMemberToggle = document.getElementById('groupCurrentMemberListToggle');
        
        if (!groupCurrentMemberToggle) {
            return; // Group chat UI not found
        }
        
        // Find the parent container of groupCurrentMemberListToggle
        const groupMemberContainer = groupCurrentMemberToggle.closest('.inline-drawer');
        
        if (!groupMemberContainer) {
            return;
        }
        
        // Create the panel
        const panel = document.createElement("div");
        panel.id = GROUP_PANEL_ID;
        panel.className = "inline-drawer wide100p flexFlowColumn";
        
        // Insert before the Current Members section
        groupMemberContainer.insertAdjacentElement("beforebegin", panel);
        
        // Render the content
        this._renderPanelContent(panel, true);
    }
    
    /**
     * Render panel HTML structure
     * @param {HTMLElement} panel - The panel element to render content into
     * @param {boolean} isGroupChat - Whether this is for group chat (affects header text)
     * @private
     */
    _renderPanelContent(panel, isGroupChat = false) {
        const isIntegrated = panel.classList.contains("inline-drawer");
        
        if (isIntegrated) {
            panel.innerHTML = `
                <div class="inline-drawer-toggle inline-drawer-header padding0 gap5px standoutHeader">
                    <div class="title_restorable flexGap5 wide100p">
                        <span class="flex1">Last Prompt Sent</span>
                        <div class="lpv-history-nav">
                            <button id="lpv-prev" class="menu_button fa-solid fa-chevron-left fa-fw" title="Previous prompt"></button>
                            <span id="lpv-history-pos" class="lpv-history-position">-/-</span>
                            <button id="lpv-next" class="menu_button fa-solid fa-chevron-right fa-fw" title="Next prompt"></button>
                        </div>
                        <button id="lpv-pin" class="menu_button fa-solid fa-thumbtack fa-fw" title="Pin to left panel"></button>
                        <button id="lpv-delete" class="menu_button fa-solid fa-trash fa-fw" title="Delete current entry"></button>
                        <button id="lpv-refresh" class="menu_button fa-solid fa-arrows-rotate fa-fw" title="Refresh"></button>
                    </div>
                    <div class="flex-container widthFitContent">
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down interactable"></div>
                    </div>
                </div>
                <div class="inline-drawer-content">
                    <div class="lpv-body">
                        <p>No prompt sent yet.</p>
                    </div>
                </div>
            `;
            
            // Detect inline drawer opening to trigger refresh while letting global drawer logic handle show/hide
            const drawerToggle = panel.querySelector(".inline-drawer-toggle");
            if (drawerToggle) {
                drawerToggle.addEventListener('click', () => {
                    const content = panel.querySelector(".inline-drawer-content");
                    if (!content) {
                        return;
                    }
                    const wasHidden = window.getComputedStyle(content).display === 'none' || content.classList.contains('hidden');
                    if (wasHidden) {
                        setTimeout(() => this.updatePanel(), 60);
                    }
                });
            }
        } else {
            // Floating panel
            panel.innerHTML = `
                <div class="lpv-header">
                    <span>Last Prompt Sent</span>
                    <div class="lpv-header-buttons">
                        <div class="lpv-history-nav">
                            <button id="lpv-prev" title="Previous prompt">←</button>
                            <span id="lpv-history-pos" class="lpv-history-position">-/-</span>
                            <button id="lpv-next" title="Next prompt">→</button>
                        </div>
                        <button id="lpv-refresh" title="Refresh">⟳</button>
                        <button id="lpv-close" title="Close">✖</button>
                    </div>
                </div>
                <div class="lpv-body"></div>
            `;
            
            panel.querySelector("#lpv-close").onclick = () => this.togglePanel();
        }

        // Attach event handlers with propagation stop
        const deleteBtn = panel.querySelector("#lpv-delete");
        if (deleteBtn) {
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                this._handleDelete();
            };
        }
        
        const refreshBtn = panel.querySelector("#lpv-refresh");
        if (refreshBtn) {
            refreshBtn.onclick = (e) => {
                e.stopPropagation();
                this.updatePanel();
            };
        }
        
        // History navigation buttons
        const prevBtn = panel.querySelector("#lpv-prev");
        if (prevBtn) {
            prevBtn.onclick = (e) => {
                e.stopPropagation();
                this._navigatePrevious();
            };
        }
        
        const nextBtn = panel.querySelector("#lpv-next");
        if (nextBtn) {
            nextBtn.onclick = (e) => {
                e.stopPropagation();
                this._navigateNext();
            };
        }
        
        // Pin button handler
        const pinBtn = panel.querySelector("#lpv-pin");
        if (pinBtn) {
            pinBtn.onclick = (e) => {
                e.stopPropagation();
                this._togglePinnedPanel();
            };
        }
    }
    
    /**
     * Handle delete button click
     * @private
     */
    _handleDelete() {
        if (this.promptStore.isViewingHistory()) {
            // Delete current history entry
            this.promptStore.deleteViewed();
        } else {
            // Clear current prompt state
            this.clearPromptState();
        }
        this.updatePanel();
    }
    
    /**
     * Navigate to previous (older) prompt
     * @private
     */
    _navigatePrevious() {
        if (this.promptStore.navigatePrevious()) {
            // Collapse non-persistent drawers when entering history view
            this._collapseNonPersistentDrawers();
            this.updatePanel();
        }
    }
    
    /**
     * Navigate to next (newer) prompt
     * @private
     */
    _navigateNext() {
        const wasViewingHistory = this.promptStore.isViewingHistory();
        if (this.promptStore.navigateNext()) {
            // Collapse non-persistent drawers when leaving history view
            if (wasViewingHistory && !this.promptStore.isViewingHistory()) {
                // Returning to latest - keep drawer states
            } else {
                this._collapseNonPersistentDrawers();
            }
            this.updatePanel();
        }
    }
    
    /**
     * Collapse drawers that should not persist while viewing history
     * Only preserves Full Prompt drawer state if it was already open
     * @private
     */
    _collapseNonPersistentDrawers() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;
        
        const drawers = panel.querySelectorAll('details[data-drawer-key]');
        drawers.forEach(drawer => {
            const key = drawer.dataset.drawerKey;
            
            // Keep Full Prompt and Prompt Diff drawers open if they were already open
            if (key === 'full-prompt' || key === 'prompt-diff') {
                const wasOpen = this.drawerStateManager.getState(key, false);
                drawer.open = wasOpen;
                return;
            }
            
            // Close all other drawers when switching history
            drawer.open = false;
        });
    }
    
    /**
     * Clear prompt state and update panel
     */
    clearPromptState() {
        this.promptStore.clear();
        // Clear saved drawer states so all drawers are closed
        try {
            this.drawerStateManager.clearAll();
        } catch (e) {
            Logger.warn('Failed to clear drawer states', e);
        }
        this.updatePanel();
    }
    
    /**
     * Toggle panel visibility
     */
    togglePanel() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;

        const isIntegrated = panel.classList.contains("inline-drawer");
        
        if (isIntegrated) {
            if (panel.style.display === "none") {
                panel.style.display = "";
                this.updatePanel();
            } else {
                panel.style.display = "none";
            }
        } else {
            panel.classList.toggle("open");
            if (panel.classList.contains("open")) {
                this.updatePanel();
            }
        }
    }
    
    /**
     * Update panel with latest prompt data
     */
    updatePanel() {
        try {
            // Update main panel
            this._updatePanelContent(PANEL_ID);
            
            // Update group chat panel if it exists
            const GROUP_PANEL_ID = 'last_prompt_panel_group';
            if (document.getElementById(GROUP_PANEL_ID)) {
                this._updatePanelContent(GROUP_PANEL_ID);
            }
            
            // Update pinned panel if it's open
            if (this.isPinned) {
                this._updatePinnedPanel();
            }
        } catch (error) {
            Logger.error("Failed to update panel:", error);
            this._showErrorState("Unable to display prompt. See console for details.");
        }
    }
    
    /**
     * Update specific panel content with latest prompt data
     * @param {string} panelId - The ID of the panel to update
     * @private
     */
    _updatePanelContent(panelId) {
        const panel = document.getElementById(panelId);
        if (!panel) {
            return;
        }

        const body = panel.querySelector(".lpv-body");
        if (!body) {
            return;
        }

        // Ensure panel is visible (for floating mode)
        if (panel.style.display === "none") {
            panel.style.display = "";
        }

        // Ensure content is visible and expanded
        body.classList.remove('hidden');

        // Update history navigation state
        this._updateHistoryNavigation(panel);
        
        // Get the prompt to display (viewed or current)
        const isViewingHistory = this.promptStore.isViewingHistory();
        const promptData = this.promptStore.getViewed();
        const currentData = this.promptStore.getCurrent();
        const previousData = this.promptStore.getPrevious();
        const previousHistory = isViewingHistory ? this.promptStore.getHistoryNeighbor(-1) : null;
        const nextHistory = isViewingHistory ? this.promptStore.getHistoryNeighbor(1) : null;
        const historyInfo = this.promptStore.getHistoryInfo();
        
        // Set data attribute for CSS styling
        if (isViewingHistory) {
            panel.setAttribute('data-viewing-history', 'true');
        } else {
            panel.removeAttribute('data-viewing-history');
        }
        
        if (!promptData) {
            body.innerHTML = "<p>No prompt sent yet.<br>Send a message to capture the prompt.</p>";
            return;
        }
        
        // Build the main prompt sections
        let html = '';
        
        // Add history indicator if viewing history
        if (isViewingHistory) {
            const historyInfo = this.promptStore.getHistoryInfo();
            html += `
                <div class="lpv-history-indicator-bar">
                    ⚠️ Viewing historical prompt (${historyInfo.current} of ${historyInfo.total})
                </div>
            `;
        }
        
        // Add persistence warning if needed
        if (this.promptStore.hasPersistenceWarning()) {
            html += `
                <div class="lpv-persistence-warning">
                    ⚠️ Session storage unavailable - history will be lost on refresh
                </div>
            `;
        }
        
        // Build all sections with proper ordering:
        // 1. Full Prompt, 2. Diff, 3. Worlds/Lorebooks, 4. Rest
        const orderedHtml = this._buildOrderedSections(
            promptData,
            currentData,
            previousData,
            isViewingHistory,
            previousHistory,
            nextHistory,
            historyInfo
        );
        html += orderedHtml;
        
        body.innerHTML = html;
        
        // Apply saved drawer states and attach listeners
        // Pass isViewingHistory flag to control drawer state behavior
        this.drawerStateManager.applyStates(body, isViewingHistory);

        // Attach on-demand history diff handler when browsing history
        if (isViewingHistory) {
            this._attachHistoryDiffHandler(panel, promptData, previousHistory, nextHistory, currentData);
        }
        
        // Attach diff collapse listener for persistence
        this.diffManager.attachCollapseListener(panel);
        // Attach worlds collapse listener for persistence
        this.worldsManager.attachCollapseListener(panel);
    }
    
    /**
     * Update history navigation controls
     * @private
     */
    _updateHistoryNavigation(panel) {
        const historyInfo = this.promptStore.getHistoryInfo();
        
        // Update position indicator
        const posEl = panel.querySelector('#lpv-history-pos');
        if (posEl) {
            if (historyInfo.total > 0) {
                posEl.textContent = `${historyInfo.current}/${historyInfo.total}`;
            } else {
                posEl.textContent = '-/-';
            }
        }
        
        // Also update pinned panel position if it exists
        const pinnedPosEl = document.querySelector('#lpv-pinned-history-pos');
        if (pinnedPosEl) {
            if (historyInfo.total > 0) {
                pinnedPosEl.textContent = `${historyInfo.current}/${historyInfo.total}`;
            } else {
                pinnedPosEl.textContent = '-/-';
            }
        }
        
        // Update button states
        const prevBtn = panel.querySelector('#lpv-prev');
        const nextBtn = panel.querySelector('#lpv-next');
        
        if (prevBtn) {
            // Can go previous if there's history and not at the oldest
            const canGoPrev = historyInfo.historyLength > 0 && 
                (historyInfo.isViewingHistory ? historyInfo.current > 1 : true);
            prevBtn.disabled = !canGoPrev;
        }
        
        if (nextBtn) {
            // Can go next if viewing history (can always return to latest)
            nextBtn.disabled = !historyInfo.isViewingHistory;
        }
        
        // Also update pinned panel buttons if they exist
        const pinnedPrevBtn = document.querySelector('#lpv-pinned-prev');
        const pinnedNextBtn = document.querySelector('#lpv-pinned-next');
        
        if (pinnedPrevBtn) {
            const canGoPrev = historyInfo.historyLength > 0 && 
                (historyInfo.isViewingHistory ? historyInfo.current > 1 : true);
            pinnedPrevBtn.disabled = !canGoPrev;
        }
        
        if (pinnedNextBtn) {
            pinnedNextBtn.disabled = !historyInfo.isViewingHistory;
        }
    }

    /**
     * Build prompt sections HTML
     * @private
     */
    _buildPromptSections(data) {
        if (data.type === PROMPT_TYPES.CHAT_COMPLETION) {
            return this.chatParser.parse(data.chat, data.metadata || {});
        } else if (data.type === PROMPT_TYPES.TEXT_COMPLETION) {
            return this.textParser.parse(data.prompt);
        }
        
        return `
            <details class="lpv-drawer" open data-drawer-key="raw-data">
                <summary class="lpv-drawer-summary">Raw Data</summary>
                <pre class="lpv-drawer-content">${escapeHtml(JSON.stringify(data, null, 2))}</pre>
            </details>
        `;
    }
    
    /**
     * Show error state in panel
     * @private
     */
    _showErrorState(message) {
        const body = document.querySelector('.lpv-body');
        if (body) {
            body.innerHTML = `
                <div class="lpv-error" style="padding: 10px; color: var(--SmartThemeEmColor, #ff6b6b);">
                    <i class="fa-solid fa-exclamation-triangle"></i>
                    <p>${escapeHtml(message)}</p>
                </div>
            `;
        }
    }
    
    /**
     * Build all sections with proper ordering
     * Priority: 1. Full Prompt, 2. Diff (current only), 3. Worlds/Lorebooks, 4. Rest
     * @private
     */
    _buildOrderedSections(promptData, currentData, previousData, isViewingHistory, previousHistory, nextHistory, historyInfo) {
        // Get all sections HTML
        const allSectionsHtml = this._buildPromptSections(promptData);
        
        // Parse the HTML to extract and reorder sections
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = allSectionsHtml;
        
        const allDrawers = Array.from(tempDiv.querySelectorAll('details[data-drawer-key]'));
        
        // Separate drawers by priority
        const fullPromptDrawer = allDrawers.find(d => d.dataset.drawerKey === 'full-prompt');
        // Filter out full-prompt and world-info (we render worlds separately with WorldsManager)
        const otherDrawers = allDrawers.filter(d => 
            d.dataset.drawerKey !== 'full-prompt' && 
            d.dataset.drawerKey !== 'world-info'
        );
        
        let orderedHtml = '';
        
        // 1. Full Prompt drawer (highest priority)
        if (fullPromptDrawer) {
            orderedHtml += fullPromptDrawer.outerHTML;
        }
        
        // 2. Diff section (current view uses previous prompt; history view is on-demand)
        orderedHtml += this._renderDiffSection(promptData, previousData, isViewingHistory, previousHistory, nextHistory, historyInfo, currentData);
        
        // 3. Worlds/Lorebooks section
        orderedHtml += this.worldsManager.renderWorldsSection(promptData, isViewingHistory ? null : previousData);
        
        // 4. All other sections (in their original order)
        otherDrawers.forEach(drawer => {
            orderedHtml += drawer.outerHTML;
        });
        
        return orderedHtml;
    }

    /**
     * Render diff section for current or history view
     * @private
     */
    _renderDiffSection(promptData, previousData, isViewingHistory, previousHistory, nextHistory, historyInfo, currentData) {
        if (!promptData) {
            return '';
        }

        if (!isViewingHistory) {
            return this.diffManager.renderDiffSection(promptData, previousData);
        }

        const position = historyInfo?.current || 0;
        const hasPrev = Boolean(previousHistory);
        const hasNext = Boolean(nextHistory);
        const hasCurrent = Boolean(currentData);
        const openAttr = this.diffManager.isCollapsed ? '' : 'open';

        const placeholder = '<div class="lpv-diff-placeholder">No diff calculated yet.</div>';

        // Build action buttons; hide previous when not available (first prompt)
        const prevButton = hasPrev ? `
            <button class="menu_button lpv-diff-history-btn interactable" data-diff-target="prev" style="flex: 1 1 auto;">
                diff with previous
            </button>
        ` : '';

        const nextButton = hasNext ? `
            <button class="menu_button lpv-diff-history-btn interactable" data-diff-target="next" style="flex: 1 1 auto;">
                diff with next
            </button>
        ` : '';

        const currentButton = `
            <button class="menu_button lpv-diff-history-btn interactable" data-diff-target="current" ${hasCurrent ? '' : 'disabled'} style="flex: 1 1 auto;">
                diff with current
            </button>
        `;

        const clearButton = `
            <button class="menu_button lpv-diff-history-btn interactable" data-diff-target="clear" style="flex: 1 1 auto;">
                clear diff
            </button>
        `;

        return `
            <details class="lpv-diff-section" ${openAttr} data-drawer-key="prompt-diff" data-lpv-diff data-lpv-history-diff="true">
                <summary class="lpv-diff-summary">
                    🔍 Prompt Diff
                </summary>
                <div class="lpv-diff-actions" style="display: flex; gap: 5px; padding: 5px; flex-wrap: wrap; width: 100%;">
                    ${prevButton}
                    ${nextButton}
                    ${currentButton}
                    ${clearButton}
                </div>
                <div class="lpv-diff-content">
                    ${hasPrev || hasNext || hasCurrent ? placeholder : '<div class="lpv-diff-placeholder">No history to diff.</div>'}
                </div>
            </details>
        `;
    }

    /**
     * Attach click handler to compute history diff on demand
     * @private
     */
    _attachHistoryDiffHandler(panel, promptData, previousHistory, nextHistory, currentData) {
        if (!promptData) {
            return;
        }

        const diffButtons = panel.querySelectorAll('.lpv-diff-history-btn');
        const diffContent = panel.querySelector('.lpv-diff-content');
        const diffSummary = panel.querySelector('.lpv-diff-summary');
        if (!diffButtons || !diffContent) {
            return;
        }

        const setPlaceholder = (message = 'No diff calculated yet.') => {
            diffContent.innerHTML = `<div class="lpv-diff-placeholder">${escapeHtml(message)}</div>`;
            if (diffSummary) {
                diffSummary.innerHTML = '🔍 Prompt Diff';
            }
        };

        diffButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const target = btn.dataset.diffTarget;

                if (target === 'clear') {
                    setPlaceholder();
                    return;
                }

                let compareWith = null;
                let newerPrompt = null;
                let olderPrompt = null;
                
                if (target === 'prev') {
                    // Compare viewed (newer) vs previous (older): 2/5 -> 3/5
                    newerPrompt = promptData;
                    olderPrompt = previousHistory;
                } else if (target === 'next') {
                    // Compare next (newer) vs viewed (older): 3/5 -> 4/5
                    newerPrompt = nextHistory;
                    olderPrompt = promptData;
                } else if (target === 'current') {
                    // Compare current (newer) vs viewed (older): 3/5 -> 5/5
                    newerPrompt = currentData;
                    olderPrompt = promptData;
                }

                if (!newerPrompt || !olderPrompt) {
                    setPlaceholder('No target prompt to diff.');
                    return;
                }

                const result = this.diffManager.computeDiff(newerPrompt, olderPrompt, { useCache: false, updateState: false });
                const statsText = result.stats ? ` (+${result.stats.additions} / -${result.stats.deletions})` : '';
                if (diffSummary) {
                    diffSummary.innerHTML = `🔍 Prompt Diff${statsText}`;
                }
                diffContent.innerHTML = result.html;
            });
        });
    }
    
    /**
     * Toggle pinned panel visibility
     * @private
     */
    _togglePinnedPanel() {
        this.isPinned = !this.isPinned;
        
        if (this.isPinned) {
            this._createPinnedPanel();
            this._closePrimaryDrawer();
        } else {
            this._destroyPinnedPanel();
        }
        
        this._updatePinButtonState();
    }
    
    /**
     * Create and show the pinned left panel
     * @private
     */
    _createPinnedPanel() {
        // Remove existing pinned panel if any
        this._destroyPinnedPanel();
        
        const pinnedPanel = document.createElement('div');
        pinnedPanel.id = 'last_prompt_pinned_panel';
        pinnedPanel.className = 'lpv-pinned-panel';
        
        // Create panel HTML structure
        pinnedPanel.innerHTML = `
            <div class="lpv-pinned-header">
                <span class="lpv-pinned-title">Last Prompt Sent</span>
                <div class="lpv-pinned-controls">
                    <div class="lpv-history-nav">
                        <button id="lpv-pinned-prev" class="menu_button fa-solid fa-chevron-left fa-fw" title="Previous prompt"></button>
                        <span id="lpv-pinned-history-pos" class="lpv-history-position">-/-</span>
                        <button id="lpv-pinned-next" class="menu_button fa-solid fa-chevron-right fa-fw" title="Next prompt"></button>
                    </div>
                    <button id="lpv-pinned-delete" class="menu_button fa-solid fa-trash fa-fw" title="Delete current entry"></button>
                    <button id="lpv-pinned-refresh" class="menu_button fa-solid fa-arrows-rotate fa-fw" title="Refresh"></button>
                    <button id="lpv-pinned-close" class="menu_button fa-solid fa-xmark fa-fw" title="Close panel"></button>
                </div>
            </div>
            <div class="lpv-pinned-body">
                <p>Loading...</p>
            </div>
        `;
        
        document.body.appendChild(pinnedPanel);
        
        // Attach close button handler
        const closeBtn = pinnedPanel.querySelector('#lpv-pinned-close');
        if (closeBtn) {
            closeBtn.onclick = () => {
                this.isPinned = false;
                this._destroyPinnedPanel();
                this._updatePinButtonState();
            };
        }
        
        // Attach history navigation handlers
        const prevBtn = pinnedPanel.querySelector('#lpv-pinned-prev');
        if (prevBtn) {
            prevBtn.onclick = () => this._navigatePrevious();
        }
        
        const nextBtn = pinnedPanel.querySelector('#lpv-pinned-next');
        if (nextBtn) {
            nextBtn.onclick = () => this._navigateNext();
        }
        
        // Attach action button handlers
        const deleteBtn = pinnedPanel.querySelector('#lpv-pinned-delete');
        if (deleteBtn) {
            deleteBtn.onclick = () => this._handleDelete();
        }
        
        const refreshBtn = pinnedPanel.querySelector('#lpv-pinned-refresh');
        if (refreshBtn) {
            refreshBtn.onclick = () => this.updatePanel();
        }
        
        // Update content
        this._updatePinnedPanel();
        
        // Show panel with animation
        requestAnimationFrame(() => {
            pinnedPanel.classList.add('open');
        });
    }
    
    /**
     * Destroy/remove the pinned panel
     * @private
     */
    _destroyPinnedPanel() {
        const pinnedPanel = document.getElementById('last_prompt_pinned_panel');
        if (pinnedPanel) {
            pinnedPanel.remove();
        }
    }
    
    /**
     * Update pinned panel content with current prompt data
     * @private
     */
    _updatePinnedPanel() {
        const pinnedPanel = document.getElementById('last_prompt_pinned_panel');
        if (!pinnedPanel) return;
        
        const body = pinnedPanel.querySelector('.lpv-pinned-body');
        if (!body) return;
        
        // Update history navigation state
        this._updateHistoryNavigation(pinnedPanel)
        
        // Get prompt data (same as main panel)
        const isViewingHistory = this.promptStore.isViewingHistory();
        const promptData = this.promptStore.getViewed();
        const currentData = this.promptStore.getCurrent();
        const previousData = this.promptStore.getPrevious();
        const previousHistory = isViewingHistory ? this.promptStore.getHistoryNeighbor(-1) : null;
        const nextHistory = isViewingHistory ? this.promptStore.getHistoryNeighbor(1) : null;
        const historyInfo = this.promptStore.getHistoryInfo();
        
        if (!promptData) {
            body.innerHTML = '<p>No prompt sent yet.<br>Send a message to capture the prompt.</p>';
            return;
        }
        
        // Build the same content as main panel
        let html = '';
        
        if (isViewingHistory) {
            const historyInfo = this.promptStore.getHistoryInfo();
            html += `
                <div class=\"lpv-history-indicator-bar\">
                    ⚠️ Viewing historical prompt (${historyInfo.current} of ${historyInfo.total})
                </div>
            `;
        }
        
        if (this.promptStore.hasPersistenceWarning()) {
            html += `
                <div class=\"lpv-persistence-warning\">
                    ⚠️ Session storage unavailable - history will be lost on refresh
                </div>
            `;
        }
        
        const orderedHtml = this._buildOrderedSections(
            promptData,
            currentData,
            previousData,
            isViewingHistory,
            previousHistory,
            nextHistory,
            historyInfo
        );
        html += orderedHtml;
        
        body.innerHTML = html;
        
        // Apply saved drawer states
        this.drawerStateManager.applyStates(body, isViewingHistory);
        
        // Attach history diff handler if needed
        if (isViewingHistory) {
            this._attachHistoryDiffHandler(pinnedPanel, promptData, previousHistory, nextHistory, currentData);
        }
        
        // Attach diff collapse listener
        this.diffManager.attachCollapseListener(pinnedPanel);
        // Attach worlds collapse listener
        this.worldsManager.attachCollapseListener(pinnedPanel);
    }
    
    /**
     * Close the primary drawer when pinned
     * @private
     */
    _closePrimaryDrawer() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;
        
        const isIntegrated = panel.classList.contains('inline-drawer');
        if (!isIntegrated) return;
        
        // Close the inline drawer (collapse it, don't hide content)
        const drawerIcon = panel.querySelector('.inline-drawer-icon');
        
        if (drawerIcon) {
            drawerIcon.classList.remove('up');
            drawerIcon.classList.add('down');
        }
        
        // Trigger the drawer close by clicking the toggle if it's open
        const drawerToggle = panel.querySelector('.inline-drawer-toggle');
        const drawerContent = panel.querySelector('.inline-drawer-content');
        
        if (drawerToggle && drawerContent) {
            // Check if drawer is currently open
            const isOpen = !drawerContent.classList.contains('hidden') && 
                           drawerContent.style.display !== 'none';
            
            if (isOpen) {
                // Trigger click to close it
                drawerToggle.click();
            }
        }
    }
    
    /**
     * Update pin button visual state
     * @private
     */
    _updatePinButtonState() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;
        
        const pinBtn = panel.querySelector('#lpv-pin');
        if (!pinBtn) return;
        
        if (this.isPinned) {
            pinBtn.classList.add('lpv-pinned-active');
            pinBtn.title = 'Unpin from left panel';
        } else {
            pinBtn.classList.remove('lpv-pinned-active');
            pinBtn.title = 'Pin to left panel';
        }
    }
}
