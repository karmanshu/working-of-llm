/**
 * PERFORMANCE.JS - Global Performance Profiler
 * Real-time performance monitoring and optimization
 * Phase 3 Core Architecture
 */

(function() {
    'use strict';

    class PerformanceProfiler {
        constructor() {
            this.metrics = {
                fps: 60,
                frameTime: 16.67,
                memory: null,
                paintTime: 0,
                layoutTime: 0,
                scriptTime: 0,
                idleTime: 0
            };
            
            this.fpsHistory = [];
            this.frameTimeHistory = [];
            this.maxHistory = 60;
            
            this.marks = new Map();
            this.measures = new Map();
            
            this.isMonitoring = false;
            this.animationId = null;
            this.lastFrameTime = 0;
            this.frameCount = 0;
            this.lastFPSUpdate = 0;
            
            // Performance observer for detailed metrics
            this.observers = [];
            
            this.init();
        }

        /**
         * Initialize profiler
         */
        init() {
            // Record page load metrics
            this.recordLoadMetrics();
            
            // Set up performance observers
            this.setupObservers();
            
            console.log('✅ Performance Profiler initialized');
        }

        /**
         * Record page load metrics
         */
        recordLoadMetrics() {
            if (window.performance?.timing) {
                const timing = window.performance.timing;
                
                window.addEventListener('load', () => {
                    setTimeout(() => {
                        this.metrics.loadTime = timing.loadEventEnd - timing.navigationStart;
                        this.metrics.domReady = timing.domContentLoadedEventEnd - timing.navigationStart;
                        this.metrics.firstPaint = this.getFirstPaint();
                        
                        // Emit load complete event
                        if (window.EventBus) {
                            window.EventBus.emit('performance:loaded', this.metrics);
                        }
                    }, 0);
                });
            }
        }

        /**
         * Get first paint time
         * @returns {number} First paint time in ms
         */
        getFirstPaint() {
            const paintEntries = performance.getEntriesByType('paint');
            const firstPaint = paintEntries.find(e => e.name === 'first-contentful-paint');
            return firstPaint ? firstPaint.startTime : 0;
        }

        /**
         * Set up performance observers
         */
        setupObservers() {
            try {
                // Long task observer
                if ('PerformanceObserver' in window) {
                    const longTaskObserver = new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) {
                            if (entry.duration > 50) {
                                this.metrics.longTasks = (this.metrics.longTasks || 0) + 1;
                                
                                if (window.EventBus) {
                                    window.EventBus.emit('performance:longtask', {
                                        duration: entry.duration,
                                        startTime: entry.startTime
                                    });
                                }
                            }
                        }
                    });
                    
                    longTaskObserver.observe({ entryTypes: ['longtask'] });
                    this.observers.push(longTaskObserver);
                }
            } catch (e) {
                // PerformanceObserver not fully supported
            }
        }

        /**
         * Start FPS monitoring
         */
        startMonitoring() {
            if (this.isMonitoring) return;
            
            this.isMonitoring = true;
            this.lastFrameTime = performance.now();
            this.lastFPSUpdate = performance.now();
            this.frameCount = 0;
            
            const tick = (timestamp) => {
                if (!this.isMonitoring) return;
                
                // Calculate frame time
                const frameTime = timestamp - this.lastFrameTime;
                this.lastFrameTime = timestamp;
                this.frameCount++;
                
                // Record frame time
                this.frameTimeHistory.push(frameTime);
                if (this.frameTimeHistory.length > this.maxHistory) {
                    this.frameTimeHistory.shift();
                }
                
                // Update FPS every second
                if (timestamp - this.lastFPSUpdate >= 1000) {
                    this.metrics.fps = this.frameCount;
                    this.metrics.frameTime = this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length;
                    
                    this.fpsHistory.push(this.metrics.fps);
                    if (this.fpsHistory.length > this.maxHistory) {
                        this.fpsHistory.shift();
                    }
                    
                    this.frameCount = 0;
                    this.lastFPSUpdate = timestamp;
                    
                    // Update memory if available
                    if (performance.memory) {
                        this.metrics.memory = {
                            used: performance.memory.usedJSHeapSize,
                            total: performance.memory.totalJSHeapSize,
                            limit: performance.memory.jsHeapSizeLimit,
                            usedMB: (performance.memory.usedJSHeapSize / 1048576).toFixed(2),
                            totalMB: (performance.memory.totalJSHeapSize / 1048576).toFixed(2)
                        };
                    }
                    
                    // Emit metrics update
                    if (window.EventBus) {
                        window.EventBus.emit('performance:update', this.getMetrics());
                    }
                }
                
                this.animationId = requestAnimationFrame(tick);
            };
            
            this.animationId = requestAnimationFrame(tick);
            console.log('[Performance] Monitoring started');
        }

        /**
         * Stop FPS monitoring
         */
        stopMonitoring() {
            this.isMonitoring = false;
            if (this.animationId) {
                cancelAnimationFrame(this.animationId);
                this.animationId = null;
            }
            console.log('[Performance] Monitoring stopped');
        }

        /**
         * Mark a performance point
         * @param {string} name - Mark name
         */
        mark(name) {
            const timestamp = performance.now();
            this.marks.set(name, timestamp);
            
            try {
                performance.mark(name);
            } catch (e) {
                // Performance API mark failed
            }
            
            return timestamp;
        }

        /**
         * Measure between two marks
         * @param {string} name - Measure name
         * @param {string} startMark - Start mark name
         * @param {string} endMark - End mark name (optional, uses current time)
         * @returns {number} Duration in ms
         */
        measure(name, startMark, endMark = null) {
            const startTime = this.marks.get(startMark);
            const endTime = endMark ? this.marks.get(endMark) : performance.now();
            
            if (startTime === undefined) {
                console.warn(`[Performance] Mark "${startMark}" not found`);
                return 0;
            }
            
            const duration = endTime - startTime;
            this.measures.set(name, duration);
            
            try {
                if (endMark) {
                    performance.measure(name, startMark, endMark);
                } else {
                    performance.measure(name, startMark);
                }
            } catch (e) {
                // Performance API measure failed
            }
            
            return duration;
        }

        /**
         * Profile a function
         * @param {string} name - Profile name
         * @param {Function} fn - Function to profile
         * @returns {*} Function result
         */
        profile(name, fn) {
            this.mark(`${name}_start`);
            
            const result = fn();
            
            // Handle async functions
            if (result instanceof Promise) {
                return result.finally(() => {
                    const duration = this.measure(name, `${name}_start`);
                    console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
                });
            }
            
            const duration = this.measure(name, `${name}_start`);
            console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
            
            return result;
        }

        /**
         * Get current metrics
         * @returns {Object} Current metrics
         */
        getMetrics() {
            return {
                ...this.metrics,
                fpsHistory: [...this.fpsHistory],
                frameTimeHistory: [...this.frameTimeHistory],
                avgFPS: this.fpsHistory.length > 0 
                    ? (this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length).toFixed(1)
                    : 60,
                avgFrameTime: this.frameTimeHistory.length > 0
                    ? (this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length).toFixed(2)
                    : 16.67,
                marks: Object.fromEntries(this.marks),
                measures: Object.fromEntries(this.measures)
            };
        }

        /**
         * Get performance score (0-100)
         * @returns {number} Performance score
         */
        getScore() {
            let score = 100;
            
            // FPS penalty
            const fpsAvg = this.fpsHistory.length > 0 
                ? this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length 
                : 60;
            if (fpsAvg < 60) {
                score -= (60 - fpsAvg) * 1.5;
            }
            
            // Frame time penalty
            const frameTimeAvg = this.frameTimeHistory.length > 0
                ? this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length
                : 16.67;
            if (frameTimeAvg > 20) {
                score -= (frameTimeAvg - 16.67);
            }
            
            // Long task penalty
            if (this.metrics.longTasks) {
                score -= this.metrics.longTasks * 2;
            }
            
            // Memory penalty (if over 100MB)
            if (this.metrics.memory?.usedMB > 100) {
                score -= (this.metrics.memory.usedMB - 100) * 0.1;
            }
            
            return Math.max(0, Math.min(100, Math.round(score)));
        }

        /**
         * Get animation cost breakdown
         * @returns {Object} Animation costs
         */
        getAnimationCosts() {
            const entries = performance.getEntriesByType('measure')
                .filter(e => e.name.startsWith('animation_'));
            
            return entries.map(e => ({
                name: e.name.replace('animation_', ''),
                duration: e.duration.toFixed(2)
            }));
        }

        /**
         * Reset all metrics
         */
        reset() {
            this.fpsHistory = [];
            this.frameTimeHistory = [];
            this.marks.clear();
            this.measures.clear();
            this.metrics.longTasks = 0;
            
            performance.clearMarks();
            performance.clearMeasures();
        }

        /**
         * Generate performance report
         * @returns {Object} Performance report
         */
        generateReport() {
            return {
                score: this.getScore(),
                metrics: this.getMetrics(),
                loadPerformance: {
                    loadTime: this.metrics.loadTime,
                    domReady: this.metrics.domReady,
                    firstPaint: this.metrics.firstPaint
                },
                runtime: {
                    fps: this.metrics.fps,
                    avgFPS: this.getMetrics().avgFPS,
                    frameTime: this.metrics.frameTime,
                    avgFrameTime: this.getMetrics().avgFrameTime,
                    longTasks: this.metrics.longTasks || 0
                },
                memory: this.metrics.memory,
                timestamp: Date.now()
            };
        }
    }

    // Create singleton instance
    const profiler = new PerformanceProfiler();

    // Expose globally
    window.PerformanceProfiler = profiler;

    // Auto-start monitoring in dev mode
    if (window.AppState?.getState('ui.devMode')) {
        profiler.startMonitoring();
    }

    console.log('✅ Performance Profiler initialized');

})();
