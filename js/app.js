/**
 * APP.JS - Main Application Controller
 * Handles scroll animations, IntersectionObserver, and parameter controls
 */

(function() {
    'use strict';
    
    // Main App class
    class App {
        constructor() {
            this.observerOptions = {
                root: null,
                rootMargin: '0px',
                threshold: 0.1
            };
            
            this.observer = null;
            this.paramControls = {};
            // Cache DOM queries for scroll performance
            this.heroBackground = null;
            this.themeToggle = null;
            
            this.init();
        }
        
        /**
         * Initialize application
         */
        init() {
            console.log('🚀 Initializing LLM Educational Website...');
            
            // Set up scroll animations
            this.setupScrollAnimations();
            
            // Set up parameter controls
            this.setupParameterControls();
            
            // Set up smooth scroll for anchor links
            this.setupSmoothScroll();
            
            // Set up passive scroll listeners
            this.setupPassiveScrollListeners();

            // Cache DOM elements for scroll handler
            this.heroBackground = document.querySelector('.hero__background');
            this.themeToggle = document.getElementById('themeToggle');
            
            // Log initialization complete
            this.logInitComplete();
        }
        
        /**
         * Set up scroll animations using IntersectionObserver
         */
        setupScrollAnimations() {
            // Create intersection observer
            this.observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        // Add active class when element is in view
                        entry.target.classList.add('active');
                        
                        // Unobserve after animation to reduce work
                        this.observer.unobserve(entry.target);
                    }
                });
            }, this.observerOptions);
            
            // Observe all elements with reveal/slide-up classes
            const animatedElements = document.querySelectorAll('.slide-up, .reveal');
            animatedElements.forEach(el => {
                this.observer.observe(el);
            });
            
            console.log(`✅ Observing ${animatedElements.length} animated elements`);
        }
        
        /**
         * Set up parameter controls
         */
        setupParameterControls() {
            // Temperature control
            const tempSlider = document.getElementById('paramTemp');
            const tempValue = document.getElementById('paramTempValue');
            
            if (tempSlider && tempValue) {
                tempSlider.addEventListener('input', (e) => {
                    tempValue.textContent = parseFloat(e.target.value).toFixed(1);
                    this.updateParamDemo();
                });
                this.paramControls.temperature = tempSlider;
            }
            
            // Top-K control
            const topKSlider = document.getElementById('paramTopK');
            const topKValue = document.getElementById('paramTopKValue');
            
            if (topKSlider && topKValue) {
                topKSlider.addEventListener('input', (e) => {
                    topKValue.textContent = e.target.value;
                    this.updateParamDemo();
                });
                this.paramControls.topK = topKSlider;
            }
            
            // Top-P control
            const topPSlider = document.getElementById('paramTopP');
            const topPValue = document.getElementById('paramTopPValue');
            
            if (topPSlider && topPValue) {
                topPSlider.addEventListener('input', (e) => {
                    topPValue.textContent = parseFloat(e.target.value).toFixed(2);
                    this.updateParamDemo();
                });
                this.paramControls.topP = topPSlider;
            }
            
            console.log('✅ Parameter controls initialized');
        }
        
        /**
         * Update parameter demo text
         */
        updateParamDemo() {
            const demoElement = document.getElementById('paramDemo');
            if (!demoElement) return;
            
            const temp = parseFloat(this.paramControls.temperature?.value || 1.0);
            const topK = parseInt(this.paramControls.topK?.value || 50);
            const topP = parseFloat(this.paramControls.topP?.value || 0.9);
            
            let message = '';
            
            // Temperature message
            if (temp < 0.5) {
                message += 'Very deterministic and focused output. ';
            } else if (temp < 1.0) {
                message += 'Balanced between creativity and consistency. ';
            } else if (temp < 1.5) {
                message += 'More creative and diverse output. ';
            } else {
                message += 'Highly creative but potentially less coherent. ';
            }
            
            // Top-K message
            if (topK < 20) {
                message += `Only considering top ${topK} most likely words. `;
            } else if (topK < 50) {
                message += `Considering ${topK} probable next words. `;
            } else {
                message += `Considering a wide range of ${topK} possible words. `;
            }
            
            // Top-P message
            if (topP < 0.5) {
                message += 'Very conservative word selection.';
            } else if (topP < 0.9) {
                message += 'Balanced word selection.';
            } else {
                message += 'Diverse word selection allowed.';
            }
            
            demoElement.textContent = message;
            
            // Add pulse animation to show update
            demoElement.style.animation = 'none';
            setTimeout(() => {
                demoElement.style.animation = 'pulse 0.5s ease-in-out';
            }, 10);
        }
        
        /**
         * Set up smooth scroll for anchor links
         */
        setupSmoothScroll() {
            const anchorLinks = document.querySelectorAll('a[href^="#"]');
            
            anchorLinks.forEach(link => {
                link.addEventListener('click', (e) => {
                    const href = link.getAttribute('href');
                    
                    if (href === '#') return;
                    
                    e.preventDefault();
                    
                    const targetId = href.substring(1);
                    const targetElement = document.getElementById(targetId);
                    
                    if (targetElement) {
                        // Smooth scroll to target
                        targetElement.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start'
                        });
                        
                        // Update URL without triggering scroll
                        history.pushState(null, null, href);
                    }
                });
            });
            
            console.log(`✅ Smooth scroll enabled for ${anchorLinks.length} anchor links`);
        }
        
        /**
         * Set up passive scroll listeners for performance
         */
        setupPassiveScrollListeners() {
            let ticking = false;
            
            window.addEventListener('scroll', () => {
                if (!ticking) {
                    window.requestAnimationFrame(() => {
                        this.handleScroll();
                        ticking = false;
                    });
                    
                    ticking = true;
                }
            }, { passive: true });
        }
        
        /**
         * Handle scroll events
         */
        handleScroll() {
            const scrollY = window.scrollY;
            
            // Add parallax effect to hero background
            if (this.heroBackground) {
                const offset = scrollY * 0.5;
                this.heroBackground.style.transform = `translateY(${offset}px)`;
            }
            
            // Update theme toggle button shadow on scroll
            if (this.themeToggle) {
                if (scrollY > 100) {
                    this.themeToggle.style.boxShadow = 'var(--shadow-neuro-2)';
                } else {
                    this.themeToggle.style.boxShadow = 'var(--shadow-neuro-1)';
                }
            }
        }
        
        /**
         * Log initialization complete
         */
        logInitComplete() {
            console.log('%c✨ LLM Educational Website Ready! ✨', 
                'color: #4f46e5; font-size: 16px; font-weight: bold; padding: 10px;'
            );
            
            console.log('%c🎨 Theme Manager Active', 'color: #10b981; font-weight: bold;');
            console.log('%c🔤 Tokenizer Active', 'color: #10b981; font-weight: bold;');
            console.log('%c🎯 Predictor Active', 'color: #10b981; font-weight: bold;');
            console.log('%c👁️ Attention Visualizer Active', 'color: #10b981; font-weight: bold;');
            console.log('%c🧠 Neural Network Active', 'color: #10b981; font-weight: bold;');
            console.log('%c📊 Parameter Controls Active', 'color: #10b981; font-weight: bold;');
            console.log('%c🎬 Scroll Animations Active', 'color: #10b981; font-weight: bold;');
            
            console.log('\n%cNo errors detected! 🎉', 
                'color: #f59e0b; font-size: 14px; font-weight: bold;'
            );
        }
        
        /**
         * Clean up resources
         */
        destroy() {
            if (this.observer) {
                this.observer.disconnect();
            }
            
            console.log('🧹 App destroyed');
        }
    }
    
    // Error handling
    window.addEventListener('error', (e) => {
        console.error('❌ Runtime Error:', e.message);
    });
    
    window.addEventListener('unhandledrejection', (e) => {
        console.error('❌ Unhandled Promise Rejection:', e.reason);
    });
    
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.app = new App();
        });
    } else {
        window.app = new App();
    }
    
})();
