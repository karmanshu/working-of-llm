/**
 * ERROR-HANDLER.JS - Error Boundary & Self-Healing System
 * Enterprise-grade error handling with automatic recovery
 * Phase 3 Core Architecture
 */

(function() {
    'use strict';

    class ErrorHandler {
        constructor() {
            this.errors = [];
            this.maxErrors = 100;
            this.errorBoundaries = new Map();
            this.recoveryStrategies = new Map();
            this.onError = null;
            this.debugMode = false;
            
            // Error frequency tracking for circuit breaker
            this.errorCounts = new Map();
            this.circuitBreakerThreshold = 5;
            this.circuitBreakerWindow = 60000; // 1 minute
            
            this.init();
        }

        /**
         * Initialize error handler
         */
        init() {
            // Global error handler
            window.addEventListener('error', (event) => {
                this.handleError({
                    type: 'runtime',
                    message: event.message,
                    filename: event.filename,
                    lineno: event.lineno,
                    colno: event.colno,
                    error: event.error
                });
            });

            // Unhandled promise rejection handler
            window.addEventListener('unhandledrejection', (event) => {
                this.handleError({
                    type: 'promise',
                    message: event.reason?.message || String(event.reason),
                    error: event.reason
                });
            });

            // Set up default recovery strategies
            this.setupDefaultRecoveries();

            console.log('✅ Error Handler initialized');
        }

        /**
         * Set up default recovery strategies
         */
        setupDefaultRecoveries() {
            // Recovery for DOM errors
            this.addRecoveryStrategy('dom', (error, context) => {
                console.warn('[ErrorHandler] Attempting DOM recovery...');
                // Try to restore default state
                if (context.element) {
                    context.element.classList.remove('error-state');
                    context.element.classList.add('recovered');
                }
                return true;
            });

            // Recovery for network errors
            this.addRecoveryStrategy('network', async (error, context) => {
                console.warn('[ErrorHandler] Attempting network recovery...');
                // Implement retry logic
                if (context.retryFn && context.retries < 3) {
                    await new Promise(r => setTimeout(r, 1000 * (context.retries + 1)));
                    return context.retryFn();
                }
                return false;
            });

            // Recovery for animation errors
            this.addRecoveryStrategy('animation', (error, context) => {
                console.warn('[ErrorHandler] Attempting animation recovery...');
                // Cancel problematic animation and reset
                if (context.animationId) {
                    cancelAnimationFrame(context.animationId);
                }
                return true;
            });

            // Recovery for state errors
            this.addRecoveryStrategy('state', (error, context) => {
                console.warn('[ErrorHandler] Attempting state recovery...');
                if (window.AppState) {
                    window.AppState.undo();
                }
                return true;
            });
        }

        /**
         * Handle an error
         * @param {Object} errorInfo - Error information
         * @returns {boolean} Whether the error was handled
         */
        handleError(errorInfo) {
            const timestamp = Date.now();
            const errorEntry = {
                ...errorInfo,
                timestamp,
                id: `err_${timestamp}_${Math.random().toString(36).substr(2, 9)}`,
                stack: errorInfo.error?.stack || new Error().stack,
                userAgent: navigator.userAgent,
                url: window.location.href
            };

            // Add to error log
            this.errors.push(errorEntry);
            if (this.errors.length > this.maxErrors) {
                this.errors.shift();
            }

            // Track error frequency
            this.trackErrorFrequency(errorInfo.message);

            // Check circuit breaker
            if (this.isCircuitOpen(errorInfo.message)) {
                console.error('[ErrorHandler] Circuit breaker open for:', errorInfo.message);
                this.showCriticalError(errorInfo);
                return false;
            }

            // Log error
            if (this.debugMode) {
                console.group('🔴 Error Captured');
                console.error('Type:', errorInfo.type);
                console.error('Message:', errorInfo.message);
                console.error('Stack:', errorEntry.stack);
                console.groupEnd();
            }

            // Emit error event
            if (window.EventBus) {
                window.EventBus.emit('error:occurred', errorEntry);
            }

            // Call custom error handler if set
            if (this.onError) {
                try {
                    this.onError(errorEntry);
                } catch (e) {
                    console.error('[ErrorHandler] Error in custom handler:', e);
                }
            }

            // Attempt recovery
            return this.attemptRecovery(errorEntry);
        }

        /**
         * Track error frequency for circuit breaker
         * @param {string} errorKey - Error identifier
         */
        trackErrorFrequency(errorKey) {
            const now = Date.now();
            
            if (!this.errorCounts.has(errorKey)) {
                this.errorCounts.set(errorKey, []);
            }

            const counts = this.errorCounts.get(errorKey);
            counts.push(now);

            // Clean old entries outside window
            const cleaned = counts.filter(t => now - t < this.circuitBreakerWindow);
            this.errorCounts.set(errorKey, cleaned);
        }

        /**
         * Check if circuit breaker is open
         * @param {string} errorKey - Error identifier
         * @returns {boolean} Whether circuit is open
         */
        isCircuitOpen(errorKey) {
            const counts = this.errorCounts.get(errorKey) || [];
            return counts.length >= this.circuitBreakerThreshold;
        }

        /**
         * Attempt to recover from error
         * @param {Object} errorEntry - Error entry
         * @returns {boolean} Whether recovery was successful
         */
        attemptRecovery(errorEntry) {
            // Determine error category
            const category = this.categorizeError(errorEntry);
            
            if (this.recoveryStrategies.has(category)) {
                try {
                    const strategy = this.recoveryStrategies.get(category);
                    const result = strategy(errorEntry.error, { errorEntry });
                    
                    if (result) {
                        console.log(`[ErrorHandler] Recovery successful for ${category} error`);
                        this.showRecoveryNotification();
                        return true;
                    }
                } catch (recoveryError) {
                    console.error('[ErrorHandler] Recovery failed:', recoveryError);
                }
            }

            return false;
        }

        /**
         * Categorize error for recovery strategy selection
         * @param {Object} errorEntry - Error entry
         * @returns {string} Error category
         */
        categorizeError(errorEntry) {
            const message = errorEntry.message?.toLowerCase() || '';
            
            if (message.includes('network') || message.includes('fetch') || message.includes('xhr')) {
                return 'network';
            }
            if (message.includes('dom') || message.includes('element') || message.includes('node')) {
                return 'dom';
            }
            if (message.includes('animation') || message.includes('requestanimationframe')) {
                return 'animation';
            }
            if (message.includes('state') || message.includes('undefined')) {
                return 'state';
            }
            
            return 'general';
        }

        /**
         * Add a recovery strategy
         * @param {string} category - Error category
         * @param {Function} strategy - Recovery function
         */
        addRecoveryStrategy(category, strategy) {
            this.recoveryStrategies.set(category, strategy);
        }

        /**
         * Create an error boundary for a function
         * @param {Function} fn - Function to wrap
         * @param {Object} options - Options
         * @returns {Function} Wrapped function
         */
        boundary(fn, options = {}) {
            const { fallback, context = {}, name = 'anonymous' } = options;
            
            return (...args) => {
                try {
                    const result = fn(...args);
                    
                    // Handle promises
                    if (result instanceof Promise) {
                        return result.catch((error) => {
                            this.handleError({
                                type: 'boundary',
                                message: error.message,
                                error,
                                context: { ...context, name, args }
                            });
                            return fallback !== undefined ? fallback : null;
                        });
                    }
                    
                    return result;
                } catch (error) {
                    this.handleError({
                        type: 'boundary',
                        message: error.message,
                        error,
                        context: { ...context, name, args }
                    });
                    return fallback !== undefined ? fallback : null;
                }
            };
        }

        /**
         * Safe DOM operation wrapper
         * @param {Function} operation - DOM operation
         * @param {*} fallback - Fallback value
         * @returns {*} Result or fallback
         */
        safeDOM(operation, fallback = null) {
            try {
                return operation();
            } catch (error) {
                this.handleError({
                    type: 'dom-safe',
                    message: error.message,
                    error
                });
                return fallback;
            }
        }

        /**
         * Show recovery notification
         */
        showRecoveryNotification() {
            // Create subtle notification
            const notification = document.createElement('div');
            notification.className = 'error-recovery-notification';
            notification.innerHTML = `
                <span>⚡ Auto-recovered from an error</span>
            `;
            notification.style.cssText = `
                position: fixed;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                background: linear-gradient(135deg, #10b981, #059669);
                color: white;
                padding: 12px 24px;
                border-radius: 12px;
                font-size: 14px;
                font-weight: 500;
                box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4);
                z-index: 10000;
                animation: errorNotificationSlideUp 0.3s ease-out;
            `;

            document.body.appendChild(notification);

            setTimeout(() => {
                notification.style.animation = 'errorNotificationFadeOut 0.3s ease-out forwards';
                setTimeout(() => notification.remove(), 300);
            }, 3000);
        }

        /**
         * Show critical error message
         * @param {Object} errorInfo - Error information
         */
        showCriticalError(errorInfo) {
            const existing = document.querySelector('.critical-error-overlay');
            if (existing) return;

            const overlay = document.createElement('div');
            overlay.className = 'critical-error-overlay';
            overlay.innerHTML = `
                <div class="critical-error-content">
                    <h2>⚠️ Something went wrong</h2>
                    <p>We encountered a repeated error. Please refresh the page.</p>
                    <button onclick="location.reload()" class="btn btn--primary">
                        Refresh Page
                    </button>
                </div>
            `;
            overlay.style.cssText = `
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.9);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 100000;
            `;

            const content = overlay.querySelector('.critical-error-content');
            content.style.cssText = `
                text-align: center;
                color: white;
                padding: 40px;
                background: rgba(255, 255, 255, 0.1);
                border-radius: 20px;
                backdrop-filter: blur(10px);
            `;

            document.body.appendChild(overlay);
        }

        /**
         * Get error log
         * @returns {Array} Error log
         */
        getErrors() {
            return [...this.errors];
        }

        /**
         * Clear error log
         */
        clearErrors() {
            this.errors = [];
            this.errorCounts.clear();
        }

        /**
         * Export errors for debugging
         * @returns {string} JSON string of errors
         */
        exportErrors() {
            return JSON.stringify(this.errors, null, 2);
        }
    }

    // Add required CSS
    const style = document.createElement('style');
    style.textContent = `
        @keyframes errorNotificationSlideUp {
            from { opacity: 0; transform: translateX(-50%) translateY(20px); }
            to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        @keyframes errorNotificationFadeOut {
            to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        }
    `;
    document.head.appendChild(style);

    // Create singleton instance
    const errorHandler = new ErrorHandler();

    // Expose globally
    window.ErrorHandler = errorHandler;

    console.log('✅ Error Handler initialized');

})();
