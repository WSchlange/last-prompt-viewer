/**
 * Event Watcher - Logs all SillyTavern events for discovery/debugging
 * This helps identify what events and data structures are available
 */
import { Logger } from './logger.js';

export class EventWatcher {
    /**
     * @param {Object} eventSource
     * @param {Object} eventTypes
     * @param {Array<string>|null} allowedEvents - If provided, only these event NAMES will be watched
     */
    constructor(eventSource, eventTypes, allowedEvents = null) {
        this.eventSource = eventSource;
        this.eventTypes = eventTypes;
        this.allowedEvents = Array.isArray(allowedEvents) ? new Set(allowedEvents) : null;
        this.enabled = true;
    }

    /**
     * Enable or disable event watching
     * @param {boolean} enabled
     */
    setEnabled(enabled) {
        this.enabled = enabled;
        Logger.info(`Event watching ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Register listeners for ALL available event types
     * This logs every event that fires with its full payload
     */
    watchAllEvents() {
        Logger.info('=== Starting Event Watcher ===');
        Logger.info('Available event types:', Object.keys(this.eventTypes));

        // Log all available event type names and values
        const eventList = Object.entries(this.eventTypes)
            .map(([name, value]) => `  ${name}: "${value}"`)
            .join('\n');
        Logger.info('Event type mappings:\n' + eventList);

        // Register a listener for each event type (respect allowedEvents if provided)
        let registered = 0;
        for (const [eventName, eventValue] of Object.entries(this.eventTypes)) {
            if (this.allowedEvents && !this.allowedEvents.has(eventName)) {
                continue;
            }
            this._watchEvent(eventName, eventValue);
            registered++;
        }

        Logger.info(`Watching ${registered} event types`);
    }

    /**
     * Watch a specific event
     * @private
     */
    _watchEvent(eventName, eventValue) {
        this.eventSource.on(eventValue, (eventData) => {
            if (!this.enabled) return;

            // Create a structured log entry
            const logEntry = {
                timestamp: new Date().toISOString(),
                eventName: eventName,
                eventValue: eventValue,
                dataType: this._getDataType(eventData),
                dataKeys: this._getDataKeys(eventData),
                data: eventData
            };

            // Log with different verbosity based on event importance
            if (this._isHighPriorityEvent(eventName)) {
                Logger.info(`📣 EVENT [${eventName}]`, logEntry);
            } else {
                Logger.info(`📣 EVENT [${eventName}]`, logEntry);
            }
        });
    }

    /**
     * Get the type of the event data
     * @private
     */
    _getDataType(data) {
        if (data === null) return 'null';
        if (data === undefined) return 'undefined';
        if (Array.isArray(data)) return `array[${data.length}]`;
        return typeof data;
    }

    /**
     * Get keys from event data if it's an object
     * @private
     */
    _getDataKeys(data) {
        if (data && typeof data === 'object' && !Array.isArray(data)) {
            return Object.keys(data);
        }
        return null;
    }

    /**
     * Determine if an event should be logged at info level
     * @private
     */
    _isHighPriorityEvent(eventName) {
        const highPriorityEvents = [
            'CHAT_COMPLETION_PROMPT_READY',
            'GENERATE_AFTER_COMBINE_PROMPTS',
            'MESSAGE_SENT',
            'MESSAGE_RECEIVED',
            'WORLD_INFO_ACTIVATED',
            'CHARACTER_MESSAGE_RENDERED',
            'USER_MESSAGE_RENDERED',
            'GENERATION_STARTED',
            'GENERATION_ENDED',
            'GENERATION_STOPPED',
        ];
        return highPriorityEvents.includes(eventName);
    }

    /**
     * Get a summary of all event types organized by category
     * @returns {Object} Categorized event types
     */
    getEventCatalog() {
        const catalog = {
            chat: [],
            generation: [],
            message: [],
            world_info: [],
            character: [],
            ui: [],
            other: []
        };

        for (const [name, value] of Object.entries(this.eventTypes)) {
            const lowerName = name.toLowerCase();
            
            if (lowerName.includes('chat') || lowerName.includes('completion')) {
                catalog.chat.push({ name, value });
            } else if (lowerName.includes('generat')) {
                catalog.generation.push({ name, value });
            } else if (lowerName.includes('message')) {
                catalog.message.push({ name, value });
            } else if (lowerName.includes('world') || lowerName.includes('info')) {
                catalog.world_info.push({ name, value });
            } else if (lowerName.includes('character') || lowerName.includes('persona')) {
                catalog.character.push({ name, value });
            } else if (lowerName.includes('ui') || lowerName.includes('panel') || lowerName.includes('drawer')) {
                catalog.ui.push({ name, value });
            } else {
                catalog.other.push({ name, value });
            }
        }

        return catalog;
    }

    /**
     * Print a formatted event catalog to console
     */
    printEventCatalog() {
        const catalog = this.getEventCatalog();
        
        Logger.info('=== SillyTavern Event Catalog ===');
        
        for (const [category, events] of Object.entries(catalog)) {
            if (events.length > 0) {
                Logger.info(`\n📁 ${category.toUpperCase()} (${events.length} events):`);
                events.forEach(e => {
                    Logger.info(`   - ${e.name}: "${e.value}"`);
                });
            }
        }
    }
}
