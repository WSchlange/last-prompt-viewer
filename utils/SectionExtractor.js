/**
 * Section Extractor - Extracts sections from text using configurable rules
 */
import { Logger } from './logger.js';
import { 
    DEFAULT_SECTION_CONFIG, 
    getSectionIcon,
    MARKDOWN_HEADER_RULE,
    BRACKET_SECTION_RULE,
    XML_SECTION_RULE
} from '../core/SectionConfig.js';

export class SectionExtractor {
    /**
     * @param {Object} config - Section configuration
     */
    constructor(config = DEFAULT_SECTION_CONFIG) {
        this.config = config;
    }

    /**
     * Update configuration
     * @param {Object} config - New configuration
     */
    setConfig(config) {
        this.config = { ...this.config, ...config };
    }

    /**
     * Extract sections from text using configured rules
     * @param {string} text - Text to extract sections from
     * @returns {Array} Array of section objects
     */
    extract(text) {
        if (!text || typeof text !== 'string') {
            return [];
        }

        const lines = text.split('\n');
        
        // Try markdown headers first (most common)
        let sections = this._extractWithRule(lines, MARKDOWN_HEADER_RULE);
        
        if (sections.length > 0) {
            return this._finalizeSections(sections, text);
        }

        // Try bracket-style sections
        sections = this._extractWithRule(lines, BRACKET_SECTION_RULE);
        
        if (sections.length > 0) {
            return this._finalizeSections(sections, text);
        }

        // Try XML-style sections
        sections = this._extractWithXmlRule(lines);
        
        if (sections.length > 0) {
            return this._finalizeSections(sections, text);
        }

        // Try separator-based splitting
        sections = this._extractBySeparators(lines);
        
        if (sections.length > 1) {
            return this._finalizeSections(sections, text);
        }

        // No sections found - return single section with all content
        return this._finalizeSections([{
            title: 'Content',
            content: text,
            level: 1,
            defaultOpen: true,
            drawerKey: 'content'
        }], text);
    }

    /**
     * Extract sections using a header-based rule
     * @private
     */
    _extractWithRule(lines, rule) {
        const sections = [];
        let currentSection = null;
        let contentLines = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const match = line.match(rule.pattern);

            if (match) {
                // Save previous section
                if (currentSection) {
                    currentSection.content = contentLines.join('\n').trim();
                    if (currentSection.content || this.config.minSectionLines === 0) {
                        sections.push(currentSection);
                    }
                }

                // Start new section
                const title = rule.extractTitle(match);
                currentSection = {
                    title: title,
                    level: rule.extractLevel ? rule.extractLevel(match) : 1,
                    icon: getSectionIcon(title, this.config.sectionIcons),
                    defaultOpen: sections.length === 0, // First section open by default
                    drawerKey: this._generateDrawerKey(title)
                };
                contentLines = [];
            } else {
                contentLines.push(line);
            }
        }

        // Don't forget the last section
        if (currentSection) {
            currentSection.content = contentLines.join('\n').trim();
            if (currentSection.content || this.config.minSectionLines === 0) {
                sections.push(currentSection);
            }
        }

        return sections;
    }

    /**
     * Extract sections using XML-style tags
     * @private
     */
    _extractWithXmlRule(lines) {
        const sections = [];
        let currentSection = null;
        let contentLines = [];
        const tagStack = [];

        const startPattern = /^<([a-zA-Z_][a-zA-Z0-9_-]*)>$/;
        const endPattern = /^<\/([a-zA-Z_][a-zA-Z0-9_-]*)>$/;

        for (const line of lines) {
            const trimmedLine = line.trim();
            const startMatch = trimmedLine.match(startPattern);
            const endMatch = trimmedLine.match(endPattern);

            if (startMatch) {
                // Save previous section if any
                if (currentSection && tagStack.length === 0) {
                    currentSection.content = contentLines.join('\n').trim();
                    if (currentSection.content) {
                        sections.push(currentSection);
                    }
                }

                const tagName = startMatch[1];
                tagStack.push(tagName);

                if (tagStack.length === 1) {
                    currentSection = {
                        title: this._formatTagName(tagName),
                        level: 1,
                        icon: getSectionIcon(tagName, this.config.sectionIcons),
                        defaultOpen: sections.length === 0,
                        drawerKey: this._generateDrawerKey(this._formatTagName(tagName))
                    };
                    contentLines = [];
                } else {
                    contentLines.push(line);
                }
            } else if (endMatch) {
                const tagName = endMatch[1];
                
                if (tagStack.length > 1) {
                    contentLines.push(line);
                }
                
                if (tagStack[tagStack.length - 1] === tagName) {
                    tagStack.pop();
                    
                    if (tagStack.length === 0 && currentSection) {
                        currentSection.content = contentLines.join('\n').trim();
                        if (currentSection.content) {
                            sections.push(currentSection);
                        }
                        currentSection = null;
                        contentLines = [];
                    }
                }
            } else {
                contentLines.push(line);
            }
        }

        // Handle unclosed section
        if (currentSection) {
            currentSection.content = contentLines.join('\n').trim();
            if (currentSection.content) {
                sections.push(currentSection);
            }
        }

        return sections;
    }

    /**
     * Extract sections by separator lines
     * @private
     */
    _extractBySeparators(lines) {
        const sections = [];
        let contentLines = [];
        let sectionIndex = 0;
        const separatorPattern = /^[-=*]{3,}$/;

        for (const line of lines) {
            if (separatorPattern.test(line.trim())) {
                if (contentLines.length > 0) {
                    const content = contentLines.join('\n').trim();
                    if (content) {
                        sectionIndex++;
                        sections.push({
                            title: `Section ${sectionIndex}`,
                            content: content,
                            level: 1,
                            icon: '📄',
                            defaultOpen: sectionIndex === 1,
                            drawerKey: `section-${sectionIndex}`
                        });
                    }
                    contentLines = [];
                }
            } else {
                contentLines.push(line);
            }
        }

        // Add remaining content
        if (contentLines.length > 0) {
            const content = contentLines.join('\n').trim();
            if (content) {
                sectionIndex++;
                sections.push({
                    title: `Section ${sectionIndex}`,
                    content: content,
                    level: 1,
                    icon: '📄',
                    defaultOpen: sectionIndex === 1,
                    drawerKey: `section-${sectionIndex}`
                });
            }
        }

        return sections;
    }

    /**
     * Format XML tag name to readable title
     * @private
     */
    _formatTagName(tagName) {
        return tagName
            .replace(/[-_]/g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    /**
     * Finalize sections - add full prompt section if configured
     * @private
     */
    _finalizeSections(sections, fullText) {
        if (this.config.includeFullPrompt && fullText) {
            sections.push({
                title: `Full Prompt (${fullText.length} characters)`,
                content: fullText,
                level: 1,
                icon: '📄',
                defaultOpen: false,
                drawerKey: 'full-prompt'
            });
        }

        return sections;
    }
    
    /**
     * Generate a stable drawer key from a title
     * @private
     */
    _generateDrawerKey(title) {
        // Convert to lowercase and replace spaces/special chars with dashes
        return title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''); // Remove leading/trailing dashes
    }
}
