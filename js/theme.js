/**
 * THEME.JS - Dark/Light Theme Toggle with localStorage
 * Handles theme switching and persistence
 */

(function() {
    'use strict';
    
    // Theme management class
    class ThemeManager {
        constructor() {
            this.themeToggle = document.getElementById('themeToggle');
            this.currentTheme = this.getStoredTheme() || this.getPreferredTheme();
            
            this.init();
        }
        
        /**
         * Initialize theme manager
         */
        init() {
            // Set initial theme
            this.setTheme(this.currentTheme, false);
            
            // Add event listener to toggle button
            if (this.themeToggle) {
                this.themeToggle.addEventListener('click', () => this.toggleTheme());
            }
            
            // Listen for system theme changes
            this.watchSystemTheme();
            
            console.log('✅ Theme Manager initialized');
        }
        
        /**
         * Get stored theme from localStorage
         * @returns {string|null} Stored theme or null
         */
        getStoredTheme() {
            try {
                return localStorage.getItem('theme');
            } catch (error) {
                console.warn('localStorage not available:', error);
                return null;
            }
        }
        
        /**
         * Get user's preferred color scheme from system
         * @returns {string} 'light' or 'dark'
         */
        getPreferredTheme() {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
                return 'light';
            }
            return 'dark';
        }
        
        /**
         * Set theme
         * @param {string} theme - 'light' or 'dark'
         * @param {boolean} animate - Whether to animate the transition
         */
        setTheme(theme, animate = true) {
            // Add transitioning class for smooth animation
            if (animate) {
                document.body.classList.add('theme-transitioning');
            }
            
            // Set data attribute on document element
            document.documentElement.setAttribute('data-theme', theme);
            
            // Store in localStorage
            try {
                localStorage.setItem('theme', theme);
            } catch (error) {
                console.warn('Could not save theme to localStorage:', error);
            }
            
            // Update current theme
            this.currentTheme = theme;
            
            // Update toggle button aria-label
            if (this.themeToggle) {
                const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
                this.themeToggle.setAttribute('aria-label', label);
            }
            
            // Remove transitioning class after animation
            if (animate) {
                setTimeout(() => {
                    document.body.classList.remove('theme-transitioning');
                }, 500);
            }
            
            console.log(`🎨 Theme set to: ${theme}`);
        }
        
        /**
         * Toggle between light and dark themes
         */
        toggleTheme() {
            const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
            this.setTheme(newTheme, true);
            
            // Add pulse animation to button
            if (this.themeToggle) {
                this.themeToggle.style.animation = 'none';
                setTimeout(() => {
                    this.themeToggle.style.animation = 'pulse 0.5s ease-in-out';
                }, 10);
            }
        }
        
        /**
         * Watch for system theme changes
         */
        watchSystemTheme() {
            if (!window.matchMedia) return;
            
            const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
            
            // Only auto-update if user hasn't manually set a preference
            const handleChange = (e) => {
                if (!this.getStoredTheme()) {
                    this.setTheme(e.matches ? 'dark' : 'light', true);
                }
            };
            
            // Modern browsers
            if (darkModeQuery.addEventListener) {
                darkModeQuery.addEventListener('change', handleChange);
            } else if (darkModeQuery.addListener) {
                // Legacy browsers
                darkModeQuery.addListener(handleChange);
            }
        }
        
        /**
         * Reset theme to system preference
         */
        resetTheme() {
            try {
                localStorage.removeItem('theme');
            } catch (error) {
                console.warn('Could not remove theme from localStorage:', error);
            }
            
            const systemTheme = this.getPreferredTheme();
            this.setTheme(systemTheme, true);
            console.log('🔄 Theme reset to system preference');
        }
    }
    
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.themeManager = new ThemeManager();
        });
    } else {
        window.themeManager = new ThemeManager();
    }
    
})();
