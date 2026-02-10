/**
 * EVENT-BUS.JS - Central Event Bus System
 * Enterprise-grade pub/sub pattern for decoupled component communication
 * Phase 3 Core Architecture
 */

(function() {
    'use strict';

    class EventBus {
        constructor() {
            this.events = new Map();
            this.history = [];
            this.maxHistory = 100;
            this.debugMode = false;
            this.wildcardListeners = new Set();
            
            // Performance tracking
            this.metrics = {
                totalEvents: 0,
                totalSubscriptions: 0,
                eventCounts: new Map()
            };
        }

        /**
         * Subscribe to an event
         * @param {string} eventName - Event name (supports namespaces: 'namespace:event')
         * @param {Function} callback - Callback function
         * @param {Object} options - Options { once: boolean, priority: number }
         * @returns {Function} Unsubscribe function
         */
        on(eventName, callback, options = {}) {
            if (typeof callback !== 'function') {
                console.error('[EventBus] Callback must be a function');
                return () => {};
            }

            if (!this.events.has(eventName)) {
                this.events.set(eventName, []);
            }

            const subscription = {
                callback,
                once: options.once || false,
                priority: options.priority || 0,
                id: this.generateId()
            };

            const listeners = this.events.get(eventName);
            listeners.push(subscription);
            
            // Sort by priority (higher first)
            listeners.sort((a, b) => b.priority - a.priority);
            
            this.metrics.totalSubscriptions++;

            if (this.debugMode) {
                console.log(`[EventBus] Subscribed to "${eventName}"`, subscription.id);
            }

            // Return unsubscribe function
            return () => this.off(eventName, subscription.id);
        }

        /**
         * Subscribe once and auto-remove
         * @param {string} eventName - Event name
         * @param {Function} callback - Callback function
         * @returns {Function} Unsubscribe function
         */
        once(eventName, callback) {
            return this.on(eventName, callback, { once: true });
        }

        /**
         * Unsubscribe from an event
         * @param {string} eventName - Event name
         * @param {string|Function} identifier - Subscription ID or callback
         */
        off(eventName, identifier) {
            if (!this.events.has(eventName)) return;

            const listeners = this.events.get(eventName);
            const newListeners = listeners.filter(sub => {
                if (typeof identifier === 'string') {
                    return sub.id !== identifier;
                }
                return sub.callback !== identifier;
            });

            if (newListeners.length === 0) {
                this.events.delete(eventName);
            } else {
                this.events.set(eventName, newListeners);
            }

            if (this.debugMode) {
                console.log(`[EventBus] Unsubscribed from "${eventName}"`);
            }
        }

        /**
         * Emit an event
         * @param {string} eventName - Event name
         * @param {*} data - Event data
         * @returns {boolean} Whether any listeners were called
         */
        emit(eventName, data = null) {
            const startTime = performance.now();
            let called = false;

            // Record in history
            this.addToHistory(eventName, data);
            
            // Update metrics
            this.metrics.totalEvents++;
            const count = this.metrics.eventCounts.get(eventName) || 0;
            this.metrics.eventCounts.set(eventName, count + 1);

            // Get listeners for exact match
            if (this.events.has(eventName)) {
                const listeners = this.events.get(eventName);
                const toRemove = [];

                listeners.forEach((sub, index) => {
                    try {
                        sub.callback(data, { eventName, timestamp: Date.now() });
                        called = true;
                        
                        if (sub.once) {
                            toRemove.push(index);
                        }
                    } catch (error) {
                        console.error(`[EventBus] Error in listener for "${eventName}":`, error);
                        // Emit error event for error handling
                        if (eventName !== 'error:listener') {
                            this.emit('error:listener', { eventName, error, data });
                        }
                    }
                });

                // Remove once listeners
                toRemove.reverse().forEach(index => {
                    listeners.splice(index, 1);
                });
            }

            // Handle namespace wildcards (e.g., 'ui:*')
            const [namespace] = eventName.split(':');
            const wildcardEvent = `${namespace}:*`;
            
            if (this.events.has(wildcardEvent)) {
                this.events.get(wildcardEvent).forEach(sub => {
                    try {
                        sub.callback(data, { eventName, timestamp: Date.now() });
                        called = true;
                    } catch (error) {
                        console.error(`[EventBus] Error in wildcard listener:`, error);
                    }
                });
            }

            // Handle global wildcard
            if (this.events.has('*')) {
                this.events.get('*').forEach(sub => {
                    try {
                        sub.callback(data, { eventName, timestamp: Date.now() });
                    } catch (error) {
                        console.error(`[EventBus] Error in global listener:`, error);
                    }
                });
            }

            if (this.debugMode) {
                const duration = (performance.now() - startTime).toFixed(2);
                console.log(`[EventBus] Emitted "${eventName}" (${duration}ms)`, data);
            }

            return called;
        }

        /**
         * Add event to history
         * @param {string} eventName - Event name
         * @param {*} data - Event data
         */
        addToHistory(eventName, data) {
            this.history.push({
                event: eventName,
                data: this.cloneData(data),
                timestamp: Date.now()
            });

            // Trim history if needed
            if (this.history.length > this.maxHistory) {
                this.history.shift();
            }
        }

        /**
         * Safely clone data for history
         * @param {*} data - Data to clone
         * @returns {*} Cloned data
         */
        cloneData(data) {
            try {
                return JSON.parse(JSON.stringify(data));
            } catch {
                return { type: typeof data, note: 'Unable to serialize' };
            }
        }

        /**
         * Generate unique subscription ID
         * @returns {string} Unique ID
         */
        generateId() {
            return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        }

        /**
         * Clear all listeners for an event
         * @param {string} eventName - Event name (optional, clears all if not provided)
         */
        clear(eventName = null) {
            if (eventName) {
                this.events.delete(eventName);
            } else {
                this.events.clear();
            }
        }

        /**
         * Get event history
         * @param {string} eventName - Filter by event name (optional)
         * @returns {Array} Event history
         */
        getHistory(eventName = null) {
            if (eventName) {
                return this.history.filter(h => h.event === eventName);
            }
            return [...this.history];
        }

        /**
         * Get metrics
         * @returns {Object} Event metrics
         */
        getMetrics() {
            return {
                ...this.metrics,
                activeSubscriptions: Array.from(this.events.values())
                    .reduce((sum, arr) => sum + arr.length, 0),
                uniqueEvents: this.events.size,
                eventCounts: Object.fromEntries(this.metrics.eventCounts)
            };
        }

        /**
         * Enable debug mode
         * @param {boolean} enabled - Enable/disable debug mode
         */
        setDebugMode(enabled) {
            this.debugMode = enabled;
            console.log(`[EventBus] Debug mode ${enabled ? 'enabled' : 'disabled'}`);
        }

        /**
         * Replay events from history
         * @param {string} eventName - Event name to replay
         */
        replay(eventName) {
            const events = this.getHistory(eventName);
            events.forEach(e => this.emit(e.event, e.data));
        }
    }

    // Create singleton instance
    const eventBus = new EventBus();

    // Expose globally
    window.EventBus = eventBus;

    // Also expose class for testing
    window.EventBusClass = EventBus;

    console.log('✅ Event Bus initialized');

})();
