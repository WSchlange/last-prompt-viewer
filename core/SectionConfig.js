/**
 * Section extraction configuration
 * Defines rules for detecting and extracting sections from text prompts
 */

/**
 * Default section rule using Markdown-style headers (# Title)
 */
export const MARKDOWN_HEADER_RULE = {
    name: 'markdown',
    description: 'Markdown-style headers (# Title, ## Subtitle, etc.)',
    // Match lines starting with one or more # followed by space and title
    pattern: /^(#{1,6})\s+(.+)$/,
    // Extract section info from match
    extractTitle: (match) => match[2].trim(),
    extractLevel: (match) => match[1].length,
    icon: '📑'
};

/**
 * XML-style section markers
 */
export const XML_SECTION_RULE = {
    name: 'xml',
    description: 'XML-style section markers (<section>, </section>)',
    pattern: /^<([a-zA-Z_][a-zA-Z0-9_-]*)>$/,
    endPattern: /^<\/([a-zA-Z_][a-zA-Z0-9_-]*)>$/,
    extractTitle: (match) => match[1],
    extractLevel: () => 1,
    icon: '🏷️'
};

/**
 * Bracket-style sections [Section Name]
 */
export const BRACKET_SECTION_RULE = {
    name: 'bracket',
    description: 'Bracket-style sections [Section Name]',
    pattern: /^\[([^\]]+)\]$/,
    extractTitle: (match) => match[1].trim(),
    extractLevel: () => 1,
    icon: '📌'
};

/**
 * SillyTavern-specific markers
 */
export const SILLYTAVERN_RULE = {
    name: 'sillytavern',
    description: 'SillyTavern-specific markers (<START>, dialogue format)',
    patterns: [
        { pattern: /^<START>$/, title: 'Example Dialogue Start', icon: '📝' },
        { pattern: /^\{\{(user|char)\}\}:/, title: (m) => `${m[1] === 'user' ? 'User' : 'Character'} Message`, icon: '💬' },
        { pattern: /^(System|Assistant|User):/, title: (m) => `${m[1]} Message`, icon: '💬' }
    ],
    icon: '🎭'
};

/**
 * Separator lines (---, ===, etc.)
 */
export const SEPARATOR_RULE = {
    name: 'separator',
    description: 'Separator lines (---, ===, ***)',
    pattern: /^[-=*]{3,}$/,
    isSeparator: true,
    icon: '➖'
};

/**
 * Default configuration with all built-in rules
 */
export const DEFAULT_SECTION_CONFIG = {
    // Primary rule for section detection (Markdown by default)
    primaryRule: MARKDOWN_HEADER_RULE,
    
    // Additional rules to check
    additionalRules: [
        BRACKET_SECTION_RULE,
        XML_SECTION_RULE,
        SILLYTAVERN_RULE
    ],
    
    // Whether to use separator lines to split sections
    useSeparators: true,
    separatorRule: SEPARATOR_RULE,
    
    // Fallback to original parsing if no sections found
    fallbackToOriginal: true,
    
    // Minimum lines in a section to consider it valid
    minSectionLines: 1,
    
    // Whether to include a "Full Prompt" section at the end
    includeFullPrompt: true,
    
    // Custom icons for detected section types
    sectionIcons: {
        'system': '📋',
        'character': '🎭',
        'personality': '🎭',
        'scenario': '🌍',
        'world': '🌍',
        'example': '📝',
        'dialogue': '💬',
        'conversation': '💬',
        'history': '💬',
        'user': '✏️',
        'assistant': '🤖',
        'instruction': '⚙️',
        'note': '📌',
        'default': '📄'
    }
};

/**
 * Get icon for a section based on its title
 * @param {string} title - Section title
 * @param {Object} iconMap - Icon mapping
 * @returns {string} Icon emoji
 */
export function getSectionIcon(title, iconMap = DEFAULT_SECTION_CONFIG.sectionIcons) {
    const lowerTitle = title.toLowerCase();
    
    for (const [keyword, icon] of Object.entries(iconMap)) {
        if (keyword !== 'default' && lowerTitle.includes(keyword)) {
            return icon;
        }
    }
    
    return iconMap.default || '📄';
}

/**
 * Create a custom section configuration
 * @param {Object} options - Configuration options
 * @returns {Object} Section configuration
 */
export function createSectionConfig(options = {}) {
    return {
        ...DEFAULT_SECTION_CONFIG,
        ...options,
        sectionIcons: {
            ...DEFAULT_SECTION_CONFIG.sectionIcons,
            ...(options.sectionIcons || {})
        }
    };
}

/**
 * Create a custom regex rule
 * @param {string} name - Rule name
 * @param {string|RegExp} pattern - Regex pattern for section headers
 * @param {Object} options - Additional options
 * @returns {Object} Section rule
 */
export function createCustomRule(name, pattern, options = {}) {
    const regexPattern = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    
    return {
        name,
        description: options.description || `Custom rule: ${name}`,
        pattern: regexPattern,
        extractTitle: options.extractTitle || ((match) => match[1] || match[0]),
        extractLevel: options.extractLevel || (() => 1),
        icon: options.icon || '📄'
    };
}
