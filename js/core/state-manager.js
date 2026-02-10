/**
 * STATE-MANAGER.JS - Custom Reactive State Management
 * Lightweight, vanilla JS state management with reactivity
 * Phase 3 Core Architecture
 */

(function() {
    'use strict';

    class StateManager {
        constructor(initialState = {}, options = {}) {
            this.state = this.deepClone(initialState);
            this.previousStates = [];
            this.futureStates = [];
            this.subscribers = new Map();
            this.middlewares = [];
            this.maxHistory = options.maxHistory || 50;
            this.persistKey = options.persistKey || null;
            this.debugMode = options.debugMode || false;
            
            // Computed properties cache
            this.computedCache = new Map();
            this.computedDeps = new Map();
            
            // Load persisted state if available
            if (this.persistKey) {
                this.loadPersistedState();
            }

            // Bind methods
            this.setState = this.setState.bind(this);
            this.getState = this.getState.bind(this);
        }

        /**
         * Deep clone an object
         * @param {*} obj - Object to clone
         * @returns {*} Cloned object
         */
        deepClone(obj) {
            if (obj === null || typeof obj !== 'object') return obj;
            if (obj instanceof Date) return new Date(obj);
            if (obj instanceof Array) return obj.map(item => this.deepClone(item));
            if (obj instanceof Object) {
                const copy = {};
                Object.keys(obj).forEach(key => {
                    copy[key] = this.deepClone(obj[key]);
                });
                return copy;
            }
            return obj;
        }

        /**
         * Get current state (or a slice of it)
         * @param {string} path - Dot-notation path (optional)
         * @returns {*} State or state slice
         */
        getState(path = null) {
            if (!path) return this.deepClone(this.state);
            
            const keys = path.split('.');
            let value = this.state;
            
            for (const key of keys) {
                if (value === undefined || value === null) return undefined;
                value = value[key];
            }
            
            return this.deepClone(value);
        }

        /**
         * Set state with partial updates
         * @param {Object|Function} update - State update or updater function
         * @param {Object} meta - Metadata for the update
         */
        setState(update, meta = {}) {
            const prevState = this.deepClone(this.state);
            
            // Calculate new state
            let newState;
            if (typeof update === 'function') {
                newState = update(this.deepClone(this.state));
            } else {
                newState = this.mergeDeep(this.deepClone(this.state), update);
            }

            // Run middlewares
            for (const middleware of this.middlewares) {
                const result = middleware(prevState, newState, meta);
                if (result === false) {
                    if (this.debugMode) {
                        console.log('[StateManager] Update blocked by middleware');
                    }
                    return; // Middleware blocked the update
                }
                if (result && typeof result === 'object') {
                    newState = result; // Middleware transformed the state
                }
            }

            // Save to history for undo
            this.previousStates.push(prevState);
            if (this.previousStates.length > this.maxHistory) {
                this.previousStates.shift();
            }
            
            // Clear future states on new change
            this.futureStates = [];

            // Apply new state
            this.state = newState;

            // Invalidate computed cache
            this.computedCache.clear();

            // Persist if enabled
            if (this.persistKey) {
                this.persistState();
            }

            // Notify subscribers
            this.notifySubscribers(prevState, newState, meta);

            // Emit event if EventBus is available
            if (window.EventBus) {
                window.EventBus.emit('state:changed', {
                    prev: prevState,
                    next: newState,
                    meta
                });
            }

            if (this.debugMode) {
                console.log('[StateManager] State updated:', { prev: prevState, next: newState, meta });
            }
        }

        /**
         * Deep merge objects
         * @param {Object} target - Target object
         * @param {Object} source - Source object
         * @returns {Object} Merged object
         */
        mergeDeep(target, source) {
            if (typeof source !== 'object' || source === null) return source;
            if (typeof target !== 'object' || target === null) return this.deepClone(source);

            const result = { ...target };
            
            Object.keys(source).forEach(key => {
                if (source[key] instanceof Object && key in target) {
                    result[key] = this.mergeDeep(target[key], source[key]);
                } else {
                    result[key] = this.deepClone(source[key]);
                }
            });

            return result;
        }

        /**
         * Subscribe to state changes
         * @param {string|Function} pathOrCallback - Path to watch or callback
         * @param {Function} callback - Callback function (if path provided)
         * @returns {Function} Unsubscribe function
         */
        subscribe(pathOrCallback, callback = null) {
            const id = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            let subscription;
            if (typeof pathOrCallback === 'function') {
                subscription = { path: null, callback: pathOrCallback };
            } else {
                subscription = { path: pathOrCallback, callback };
            }

            this.subscribers.set(id, subscription);

            return () => this.subscribers.delete(id);
        }

        /**
         * Notify all subscribers
         * @param {Object} prevState - Previous state
         * @param {Object} newState - New state
         * @param {Object} meta - Update metadata
         */
        notifySubscribers(prevState, newState, meta) {
            this.subscribers.forEach((sub) => {
                try {
                    if (sub.path) {
                        // Check if the specific path changed
                        const prevValue = this.getValueAtPath(prevState, sub.path);
                        const newValue = this.getValueAtPath(newState, sub.path);
                        
                        if (!this.isEqual(prevValue, newValue)) {
                            sub.callback(newValue, prevValue, meta);
                        }
                    } else {
                        // Global subscriber
                        sub.callback(newState, prevState, meta);
                    }
                } catch (error) {
                    console.error('[StateManager] Error in subscriber:', error);
                }
            });
        }

        /**
         * Get value at dot-notation path
         * @param {Object} obj - Object to traverse
         * @param {string} path - Dot-notation path
         * @returns {*} Value at path
         */
        getValueAtPath(obj, path) {
            return path.split('.').reduce((acc, key) => acc?.[key], obj);
        }

        /**
         * Check equality (shallow for performance)
         * @param {*} a - First value
         * @param {*} b - Second value
         * @returns {boolean} Whether values are equal
         */
        isEqual(a, b) {
            if (a === b) return true;
            if (typeof a !== typeof b) return false;
            if (typeof a !== 'object') return false;
            if (a === null || b === null) return false;
            
            const keysA = Object.keys(a);
            const keysB = Object.keys(b);
            
            if (keysA.length !== keysB.length) return false;
            
            return keysA.every(key => a[key] === b[key]);
        }

        /**
         * Undo last state change
         * @returns {boolean} Whether undo was successful
         */
        undo() {
            if (this.previousStates.length === 0) return false;

            this.futureStates.push(this.deepClone(this.state));
            this.state = this.previousStates.pop();
            
            this.computedCache.clear();
            
            if (this.persistKey) {
                this.persistState();
            }

            // Notify subscribers with undo meta
            this.notifySubscribers(
                this.futureStates[this.futureStates.length - 1],
                this.state,
                { type: 'undo' }
            );

            return true;
        }

        /**
         * Redo last undone change
         * @returns {boolean} Whether redo was successful
         */
        redo() {
            if (this.futureStates.length === 0) return false;

            const prevState = this.deepClone(this.state);
            this.previousStates.push(prevState);
            this.state = this.futureStates.pop();
            
            this.computedCache.clear();
            
            if (this.persistKey) {
                this.persistState();
            }

            this.notifySubscribers(prevState, this.state, { type: 'redo' });

            return true;
        }

        /**
         * Add middleware
         * @param {Function} middleware - Middleware function (prevState, nextState, meta) => boolean|Object
         */
        use(middleware) {
            if (typeof middleware === 'function') {
                this.middlewares.push(middleware);
            }
        }

        /**
         * Create a computed value
         * @param {string} name - Computed name
         * @param {Function} computeFn - Compute function
         * @param {Array} deps - Dependency paths
         */
        computed(name, computeFn, deps = []) {
            this.computedDeps.set(name, { fn: computeFn, deps });
        }

        /**
         * Get computed value
         * @param {string} name - Computed name
         * @returns {*} Computed value
         */
        getComputed(name) {
            if (this.computedCache.has(name)) {
                return this.computedCache.get(name);
            }

            const config = this.computedDeps.get(name);
            if (!config) return undefined;

            const value = config.fn(this.state);
            this.computedCache.set(name, value);
            return value;
        }

        /**
         * Persist state to localStorage
         */
        persistState() {
            try {
                localStorage.setItem(this.persistKey, JSON.stringify(this.state));
            } catch (error) {
                console.warn('[StateManager] Failed to persist state:', error);
            }
        }

        /**
         * Load persisted state from localStorage
         */
        loadPersistedState() {
            try {
                const stored = localStorage.getItem(this.persistKey);
                if (stored) {
                    this.state = this.mergeDeep(this.state, JSON.parse(stored));
                }
            } catch (error) {
                console.warn('[StateManager] Failed to load persisted state:', error);
            }
        }

        /**
         * Reset state to initial
         * @param {Object} initialState - Initial state to reset to
         */
        reset(initialState = {}) {
            const prevState = this.deepClone(this.state);
            this.state = this.deepClone(initialState);
            this.previousStates = [];
            this.futureStates = [];
            this.computedCache.clear();
            
            if (this.persistKey) {
                this.persistState();
            }

            this.notifySubscribers(prevState, this.state, { type: 'reset' });
        }

        /**
         * Get debug info
         * @returns {Object} Debug information
         */
        getDebugInfo() {
            return {
                currentState: this.deepClone(this.state),
                historyLength: this.previousStates.length,
                futureLength: this.futureStates.length,
                subscriberCount: this.subscribers.size,
                middlewareCount: this.middlewares.length,
                computedCount: this.computedDeps.size
            };
        }
    }

    // Create global app state instance
    const AppState = new StateManager({
        // UI State
        ui: {
            theme: 'dark',
            devMode: false,
            accessibilityMode: false,
            hackerMode: false,
            storyModeActive: false,
            currentSection: 'hero'
        },
        // User preferences
        preferences: {
            reducedMotion: false,
            highContrast: false,
            dyslexiaFont: false,
            fontSize: 'normal'
        },
        // Performance metrics
        performance: {
            fps: 60,
            memory: 0,
            loadTime: 0
        },
        // Feature flags
        features: {
            devDashboard: true,
            audit: true,
            cinematic: true
        }
    }, {
        persistKey: 'llm-edu-state',
        debugMode: false
    });

    // Expose globally
    window.StateManager = StateManager;
    window.AppState = AppState;

    console.log('✅ State Manager initialized');

})();
