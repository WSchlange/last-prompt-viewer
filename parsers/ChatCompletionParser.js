/**
 * Parser for chat completion prompts (OpenAI format)
 */
import { Logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/html.js';

export class ChatCompletionParser {
    /**
     * Parse chat completion data into sections
     * @param {Array} chat - Chat messages
     * @param {Object} metadata - Event metadata
     * @returns {string} HTML string with sections
     */
    parse(chat, metadata = {}) {
        
        if (!Array.isArray(chat)) {
            Logger.error("Chat is not an array:", typeof chat);
            return `<p>Invalid chat data</p>`;
        }

        const sections = this._extractSections(chat, metadata);
        return this._buildHTML(sections);
    }
    
    /**
     * Extract sections from chat data
     * @private
     */
    _extractSections(chat, metadata) {
        const sections = [];
        
        // Extract different message types
        const systemMessages = chat.filter(m => m.role === 'system');
        const userMessages = chat.filter(m => m.role === 'user');
        const assistantMessages = chat.filter(m => m.role === 'assistant');
        
        // 1. System Prompt(s)
        if (systemMessages.length > 0) {
            sections.push({
                title: `📋 System Prompt${systemMessages.length > 1 ? 's' : ''} (${systemMessages.length})`,
                content: systemMessages.map((m, i) => {
                    if (systemMessages.length > 1) {
                        return `[System ${i + 1}]\n${m.content}`;
                    }
                    return m.content;
                }).join('\n\n---\n\n'),
                defaultOpen: false,
                drawerKey: 'system-prompt'
            });
        }

        // 2. World Info (from metadata)
        if (metadata.worldInfo && metadata.worldInfo.length > 0) {
            sections.push({
                title: `🌍 World Info (${metadata.worldInfo.length} entries)`,
                content: metadata.worldInfo.map((entry, i) => {
                    return `[Entry ${i + 1}]\n${JSON.stringify(entry, null, 2)}`;
                }).join('\n\n---\n\n'),
                defaultOpen: false,
                drawerKey: 'world-info'
            });
        } else if (metadata.worldInfoCount > 0) {
            sections.push({
                title: `🌍 World Info (${metadata.worldInfoCount} entries activated)`,
                content: 'World Info entries were activated but details are not available in metadata.',
                defaultOpen: false,
                drawerKey: 'world-info'
            });
        }

        // 3. Conversation History (without the last user message)
        const historyMessages = [];
        for (let i = 0; i < chat.length - 1; i++) {
            if (chat[i].role === 'user' || chat[i].role === 'assistant') {
                historyMessages.push(chat[i]);
            }
        }
        
        if (historyMessages.length > 0) {
            sections.push({
                title: `💬 Conversation History (${historyMessages.length} messages)`,
                content: historyMessages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n---\n\n'),
                defaultOpen: false,
                drawerKey: 'conversation-history'
            });
        }

        // 4. Last User Input
        const lastMessage = chat[chat.length - 1];
        if (lastMessage && lastMessage.role === 'user') {
            sections.push({
                title: '✏️ Last User Input',
                content: lastMessage.content,
                defaultOpen: false,
                drawerKey: 'last-user-input'
            });
        }

        // 5. Full Prompt
        sections.push({
            title: `📄 Full Prompt (${chat.length} messages)`,
            content: chat.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n---\n\n'),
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
            .map(s => `
                <details class="lpv-drawer" data-drawer-key="${s.drawerKey || ''}">
                    <summary class="lpv-drawer-summary">${s.title}</summary>
                    <pre class="lpv-drawer-content">${escapeHtml(s.content || "(empty)")}</pre>
                </details>
            `)
            .join("");
        return html;
    }
}
