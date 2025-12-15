/**
 * DiffManager - Independent module for computing and displaying prompt diffs
 * 
 * This module is designed to work independently from the rest of the extension
 * to avoid interfering with existing functionality.
 */
import { Logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/html.js';

export class DiffManager {
    constructor() {
        // Persist collapse state (default: collapsed)
        this.isCollapsed = this._loadCollapseState();
        
        // Cache to avoid recomputing when nothing changed
        this._lastCurrentHash = null;
        this._lastPreviousHash = null;
        this._cachedDiffHtml = null;
        
        // Track last valid prompt text for skipping world_info_only
        this._lastValidPromptText = null;
        this._lastValidPromptHash = null;
    }

    /**
     * Compute diff between current and previous prompts
     * @param {Object} currentPrompt - Current prompt data
     * @param {Object} previousPrompt - Previous prompt data
     * @returns {Object} Diff result with HTML and metadata
     */
    computeDiff(currentPrompt, previousPrompt, options = {}) {
        const { useCache = true, updateState = true } = options;
        // Check if we have enough data
        if (!currentPrompt) {
            return {
                available: false,
                html: this._renderPlaceholder('No current prompt available.'),
                stats: null
            };
        }

        if (!previousPrompt) {
            // Serialize current prompt and show it as the first prompt in the diff drawer
            try {
                const currentTextFirst = this._serializePrompt(currentPrompt);
                if (currentTextFirst) {
                    const htmlFirst = this._renderFullPromptHtml(currentTextFirst);
                    const emptyStats = { additions: 0, deletions: 0, unchanged: 0 };
                    // Cache this as the last valid prompt for future comparisons
                    if (updateState) {
                        this._lastValidPromptText = currentTextFirst;
                        this._lastValidPromptHash = this._hash(currentTextFirst);
                        // Also prime the diff cache so subsequent identical prompts hit cache
                        this._lastCurrentHash = this._lastValidPromptHash;
                        this._lastPreviousHash = this._lastValidPromptHash;
                        this._cachedDiffHtml = htmlFirst;
                        this._cachedStats = emptyStats;
                    }
                    return {
                        available: true,
                        html: htmlFirst,
                        stats: emptyStats,
                        fromCache: false
                    };
                }
            } catch (e) {
                Logger.warn('[PromptDiff] Failed to serialize first prompt', e);
            }

            return {
                available: false,
                html: this._renderPlaceholder('Diff available after the next prompt.'),
                stats: null
            };
        }

        // Serialize prompts for comparison
        const currentText = this._serializePrompt(currentPrompt);
        const previousText = this._serializePrompt(previousPrompt);

        // If current prompt is empty (world_info_only), skip diff but keep last valid prompt
        if (!currentText) {
            if (this._lastValidPromptText) {
                const html = this._renderFullPromptHtml(this._lastValidPromptText);
                return {
                    available: false,
                    html: html,
                    stats: null
                };
            }
            return {
                available: false,
                html: this._renderPlaceholder('Diff not available for world_info-only updates.'),
                stats: null
            };
        }

        // If previous is empty but we have a cached valid prompt, use that
        let compareText = previousText;
        if (!previousText && this._lastValidPromptText) {
            compareText = this._lastValidPromptText;
        } else if (!previousText) {
            // Update cache with current valid prompt for next time
            if (updateState) {
                this._lastValidPromptText = currentText;
                this._lastValidPromptHash = this._hash(currentText);
            }
            return {
                available: false,
                html: this._renderPlaceholder('Diff available after the next prompt.'),
                stats: null
            };
        }

        // Check cache
        const currentHash = this._hash(currentText);
        const previousHash = this._hash(compareText);

        if (useCache && currentHash === this._lastCurrentHash && previousHash === this._lastPreviousHash) {
            return {
                available: true,
                html: this._cachedDiffHtml,
                stats: this._cachedStats,
                fromCache: true
            };
        }
        
        // Compute line-by-line diff
        const diff = this._computeLineDiff(compareText, currentText);

        // Generate HTML: if there are no changes, show the full prompt instead of an empty diff
        let html;
        if (diff.stats.additions === 0 && diff.stats.deletions === 0) {
            html = this._renderFullPromptHtml(currentText);
        } else {
            html = this._renderDiff(diff);
        }
        
        // Update cache/state if enabled
        if (updateState) {
            this._lastCurrentHash = currentHash;
            this._lastPreviousHash = previousHash;
            this._cachedDiffHtml = html;
            this._cachedStats = diff.stats;
            // Store current as last valid prompt for future comparisons
            this._lastValidPromptText = currentText;
            this._lastValidPromptHash = currentHash;
        }

        return {
            available: true,
            html: html,
            stats: diff.stats,
            fromCache: false
        };
    }

    /**
     * Render the full prompt as HTML for display when no diff is shown
     * @private
     */
    _renderFullPromptHtml(text, title = 'Full Prompt') {
        // Render as diff container without any +/- markers
        const lines = text.split('\n');
        const lineHtml = lines.map((line, index) => {
            const lineNum = index + 1;
            const escapedContent = escapeHtml(line || '');
            return `<div class="lpv-diff-line lpv-diff-unchanged"><span class="lpv-diff-linenum">${lineNum}</span><span class="lpv-diff-prefix"> </span>${escapedContent}</div>`;
        }).join('');
        
        return `<div class="lpv-diff-container"><pre class="lpv-diff-pre">${lineHtml}</pre></div>`;
    }

    /**
     * Render the diff section for the UI
     * @param {Object} currentPrompt - Current prompt
     * @param {Object} previousPrompt - Previous prompt
     * @returns {string} HTML string for the diff section
     */
    renderDiffSection(currentPrompt, previousPrompt) {
        const result = this.computeDiff(currentPrompt, previousPrompt);
        const openAttr = this.isCollapsed ? '' : 'open';
        
        const statsText = result.stats 
            ? ` (+${result.stats.additions} / -${result.stats.deletions})` 
            : '';
        
        return `
            <details class="lpv-diff-section" ${openAttr} data-drawer-key="prompt-diff" data-lpv-diff>
                <summary class="lpv-diff-summary">
                    🔍 Prompt Diff${statsText}
                </summary>
                <div class="lpv-diff-content">
                    ${result.html}
                </div>
            </details>
        `;
    }

    /**
     * Serialize prompt data to text for comparison
     * @private
     */
    _serializePrompt(promptData) {
        if (!promptData) {
            return '';
        }

        // PREFER CHAT ARRAY when present (even for text_completion type)
        // This gives better diffs showing the structured conversation
        if (Array.isArray(promptData.chat) && promptData.chat.length > 0) {
            return promptData.chat
                .map(m => `# [${m.role?.toUpperCase() || 'UNKNOWN'}]\n${m.content || ''}`)
                .join('\n\n---\n\n');
        }

        // Fallback to text prompt if no chat array
        if (promptData.prompt) {
            return promptData.prompt;
        }

        // Do not include world_info_only contents in prompt diff (ignore)
        if (promptData.type === 'world_info_only') {
            return '';
        }

        // Last resort fallback - return empty string
        Logger.warn('[PromptDiff] Unable to serialize prompt data for diff');
        Logger.warn(promptData);
        return '';
    }

    /**
     * Compute line-by-line diff using Myers algorithm (simplified)
     * @private
     */
    _computeLineDiff(oldText, newText) {
        const oldLines = oldText.split('\n');
        const newLines = newText.split('\n');
        
        const result = [];
        let additions = 0;
        let deletions = 0;
        let unchanged = 0;

        // Use Longest Common Subsequence approach for better diffs
        const lcs = this._computeLCS(oldLines, newLines);
        
        let oldIdx = 0;
        let newIdx = 0;
        let lcsIdx = 0;

        while (oldIdx < oldLines.length || newIdx < newLines.length) {
            if (lcsIdx < lcs.length && 
                oldIdx < oldLines.length && 
                newIdx < newLines.length &&
                oldLines[oldIdx] === lcs[lcsIdx] && 
                newLines[newIdx] === lcs[lcsIdx]) {
                // Unchanged line
                result.push({ type: 'unchanged', content: oldLines[oldIdx] });
                unchanged++;
                oldIdx++;
                newIdx++;
                lcsIdx++;
            } else if (oldIdx < oldLines.length && 
                       (lcsIdx >= lcs.length || oldLines[oldIdx] !== lcs[lcsIdx])) {
                // Deleted line
                result.push({ type: 'deleted', content: oldLines[oldIdx] });
                deletions++;
                oldIdx++;
            } else if (newIdx < newLines.length) {
                // Added line
                result.push({ type: 'added', content: newLines[newIdx] });
                additions++;
                newIdx++;
            }
        }

        return {
            lines: result,
            stats: { additions, deletions, unchanged }
        };
    }

    /**
     * Compute Longest Common Subsequence
     * @private
     */
    _computeLCS(arr1, arr2) {
        const m = arr1.length;
        const n = arr2.length;
        
        // Optimization: limit comparison for very long arrays
        if (m * n > 1000000) {
            return this._simplifiedLCS(arr1, arr2);
        }

        const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (arr1[i - 1] === arr2[j - 1]) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
                }
            }
        }

        // Backtrack to find LCS
        const lcs = [];
        let i = m, j = n;
        while (i > 0 && j > 0) {
            if (arr1[i - 1] === arr2[j - 1]) {
                lcs.unshift(arr1[i - 1]);
                i--;
                j--;
            } else if (dp[i - 1][j] > dp[i][j - 1]) {
                i--;
            } else {
                j--;
            }
        }

        return lcs;
    }

    /**
     * Simplified LCS for very large arrays (performance optimization)
     * @private
     */
    _simplifiedLCS(arr1, arr2) {
        const set2 = new Set(arr2);
        return arr1.filter(item => set2.has(item));
    }

    /**
     * Render diff lines to HTML
     * @private
     */
    _renderDiff(diff) {
        if (!diff.lines || diff.lines.length === 0) {
            return this._renderPlaceholder('No differences found.');
        }

        // Check if there are any actual changes
        if (diff.stats.additions === 0 && diff.stats.deletions === 0) {
            return this._renderPlaceholder('Prompts are identical.');
        }

        const lines = diff.lines.map((line, index) => {
            const lineNum = index + 1;
            const escapedContent = escapeHtml(line.content || '');
            
            switch (line.type) {
                case 'added':
                    return `<div class="lpv-diff-line lpv-diff-added"><span class="lpv-diff-linenum">${lineNum}</span><span class="lpv-diff-prefix">+</span>${escapedContent}</div>`;
                case 'deleted':
                    return `<div class="lpv-diff-line lpv-diff-deleted"><span class="lpv-diff-linenum">${lineNum}</span><span class="lpv-diff-prefix">-</span>${escapedContent}</div>`;
                default:
                    return `<div class="lpv-diff-line lpv-diff-unchanged"><span class="lpv-diff-linenum">${lineNum}</span><span class="lpv-diff-prefix"> </span>${escapedContent}</div>`;
            }
        }).join('');

        return `<div class="lpv-diff-container"><pre class="lpv-diff-pre">${lines}</pre></div>`;
    }

    /**
     * Render placeholder message
     * @private
     */
    _renderPlaceholder(message) {
        return `<div class="lpv-diff-placeholder">${escapeHtml(message)}</div>`;
    }

    /**
     * Simple hash function for caching
     * @private
     */
    _hash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return hash.toString(36);
    }

    /**
     * Load collapse state from localStorage
     * @private
     */
    _loadCollapseState() {
        try {
            const state = localStorage.getItem('lpv_diff_collapsed');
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
            localStorage.setItem('lpv_diff_collapsed', String(collapsed));
        } catch (e) {
            Logger.warn('Could not save collapse state:', e);
        }
    }

    /**
     * Attach event listener to track collapse state
     * @param {HTMLElement} panel - The panel element
     */
    attachCollapseListener(panel) {
        const diffSection = panel.querySelector('[data-lpv-diff]');
        if (diffSection) {
            diffSection.addEventListener('toggle', (e) => {
                this.saveCollapseState(!e.target.open);
            });
        }
    }
}
