/**
 * Parser for text completion prompts (raw text format)
 */
import { Logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/html.js';
import { SectionExtractor } from '../utils/SectionExtractor.js';
import { DEFAULT_SECTION_CONFIG, createCustomRule } from '../core/SectionConfig.js';

export class TextCompletionParser {
    constructor() {
        // Initialize section extractor with default config
        this.sectionExtractor = new SectionExtractor(DEFAULT_SECTION_CONFIG);
        
        // Use regex-based extraction by default
        this.useRegexExtraction = true;
    }

    /**
     * Configure section extraction
     * @param {Object} config - Section configuration
     */
    setConfig(config) {
        this.sectionExtractor.setConfig(config);
    }

    /**
     * Add a custom section rule
     * @param {string} name - Rule name
     * @param {string|RegExp} pattern - Regex pattern
     * @param {Object} options - Rule options
     */
    addCustomRule(name, pattern, options = {}) {
        const rule = createCustomRule(name, pattern, options);
        // Store custom rules for potential future use
        if (!this.customRules) this.customRules = [];
        this.customRules.push(rule);
        Logger.info(`Added custom section rule: ${name}`);
    }

    /**
     * Enable or disable regex-based extraction
     * @param {boolean} enabled
     */
    setRegexExtraction(enabled) {
        this.useRegexExtraction = enabled;
        Logger.info(`Regex extraction ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Parse text completion data into sections
     * @param {string} prompt - Raw prompt text
     * @returns {string} HTML string with sections
     */
    parse(prompt) {
        if (typeof prompt !== 'string') {
            prompt = JSON.stringify(prompt, null, 2);
        }

        let sections;
        
        if (this.useRegexExtraction) {
            // Try regex-based extraction first
            sections = this.sectionExtractor.extract(prompt);
            
            // If only one section (no headers found), fallback to original logic
            if (sections.length <= 2) { // 2 because we always add "Full Prompt"
                sections = this._extractSectionsOriginal(prompt);
            }
        } else {
            // Use original extraction logic
            sections = this._extractSectionsOriginal(prompt);
        }

        return this._buildHTML(sections);
    }
    
    /**
     * Original section extraction logic (fallback)
     * @private
     */
    _extractSectionsOriginal(prompt) {
        const sections = [];
        const lines = prompt.split('\n');
        
        // Storage for different section types
        let systemPrompt = [];
        let characterCard = [];
        let examples = [];
        let conversation = [];
        let instructions = [];
        
        let inExamples = false;
        let inCharacterCard = false;
        
        // Parse line by line
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            // Detect <START> for examples
            if (line.trim() === '<START>') {
                inExamples = true;
                continue;
            }
            
            // Detect character card sections
            if (line.match(/^\[.*Personality.*\]|^\[.*body.*\]/i)) {
                inCharacterCard = true;
                characterCard.push(line);
                continue;
            }
            
            // Detect instructions at the end
            if (line.match(/^(Ignore previous|Summarize|Your response should)/i)) {
                instructions.push(line);
                continue;
            }
            
            if (inExamples) {
                examples.push(line);
            } else if (inCharacterCard) {
                characterCard.push(line);
                if (line.trim() === '') inCharacterCard = false;
            } else if (line.match(/^\w+:/)) {
                conversation.push(line);
            } else {
                systemPrompt.push(line);
            }
        }
        
        // Build sections based on what we found
        if (systemPrompt.length > 0 && systemPrompt.join('').trim()) {
            sections.push({
                title: '📋 System Prompt',
                content: systemPrompt.join('\n'),
                defaultOpen: false,
                drawerKey: 'system-prompt'
            });
        }
        
        if (characterCard.length > 0) {
            sections.push({
                title: '🎭 Character Card',
                content: characterCard.join('\n'),
                defaultOpen: false,
                drawerKey: 'character-card'
            });
        }
        
        if (examples.length > 0) {
            sections.push({
                title: '📝 Example Dialogues',
                content: examples.join('\n'),
                defaultOpen: false,
                drawerKey: 'example-dialogues'
            });
        }
        
        if (conversation.length > 0) {
            // Extract last user message
            const lastUserLine = conversation.filter(l => l.match(/^William:|^User:|^\{\{user\}\}:/i)).pop();
            const conversationWithoutLast = lastUserLine ? conversation.slice(0, -1) : conversation;

            if (conversationWithoutLast.length > 0) {
                sections.push({
                    title: `💬 Conversation History (${conversationWithoutLast.length} lines)`,
                    content: conversationWithoutLast.join('\n'),
                    defaultOpen: false,
                    drawerKey: 'conversation-history'
                });
            }

            if (lastUserLine) {
                sections.push({
                    title: '✏️ Last User Input',
                    content: lastUserLine,
                    defaultOpen: false,
                    drawerKey: 'last-user-input'
                });
            }
        }
        
        if (instructions.length > 0) {
            sections.push({
                title: '⚙️ Instructions',
                content: instructions.join('\n'),
                defaultOpen: false,
                drawerKey: 'instructions'
            });
        }
        
        // Always include full prompt
        sections.push({
            title: `📄 Full Prompt (${prompt.length} characters)`,
            content: prompt,
            defaultOpen: false,
            drawerKey: 'full-prompt'
        });

        return sections;
    }
    
    /**
     * Build HTML from sections
     * @private
     */
    _buildHTML(sections) {
        const html = sections
            .map(s => {
                // Support both formats: icon in title or separate icon property
                const title = s.icon && !s.title.match(/^[\p{Emoji}]/u) 
                    ? `${s.icon} ${s.title}` 
                    : s.title;
                    
                return `
                <details class="lpv-drawer" data-drawer-key="${s.drawerKey || ''}">
                    <summary class="lpv-drawer-summary">${title}</summary>
                    <pre class="lpv-drawer-content">${escapeHtml(s.content || "(empty)")}</pre>
                </details>
            `;
            })
            .join("");
        return html;
    }
}
