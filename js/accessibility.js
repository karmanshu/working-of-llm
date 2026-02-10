/**
 * ACCESSIBILITY.JS - Ultra Accessibility Mode
 * Dyslexia font, high contrast, reduced motion, keyboard navigation
 * Phase 3 Final God Mode
 */

(function() {
    'use strict';

    class AccessibilityManager {
        constructor() {
            this.panelVisible = false;
            this.settings = {
                dyslexiaFont: false,
                highContrast: false,
                reducedMotion: false,
                largeText: false,
                keyboardMode: false
            };
            
            this.init();
        }

        init() {
            this.loadSettings();
            this.applySettings();
            this.injectUI();
            this.injectSkipLinks();
            this.injectAnnouncer();
            this.setupKeyboardNavigation();
            
            console.log('♿ Accessibility Manager initialized');
        }

        loadSettings() {
            try {
                const saved = localStorage.getItem('llm-edu-a11y');
                if (saved) {
                    this.settings = { ...this.settings, ...JSON.parse(saved) };
                }
            } catch (e) {
                console.warn('Could not load accessibility settings');
            }
            
            // Check for system preferences
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                this.settings.reducedMotion = true;
            }
        }

        saveSettings() {
            try {
                localStorage.setItem('llm-edu-a11y', JSON.stringify(this.settings));
            } catch (e) {
                console.warn('Could not save accessibility settings');
            }
        }

        applySettings() {
            const body = document.body;
            
            body.classList.toggle('dyslexia-mode', this.settings.dyslexiaFont);
            body.classList.toggle('high-contrast-mode', this.settings.highContrast);
            body.classList.toggle('reduced-motion-mode', this.settings.reducedMotion);
            body.classList.toggle('large-text-mode', this.settings.largeText);
            body.classList.toggle('keyboard-mode', this.settings.keyboardMode);
            
            // Update toggle states in UI
            Object.keys(this.settings).forEach(key => {
                const toggle = document.querySelector(`[data-a11y="${key}"]`);
                if (toggle) {
                    toggle.classList.toggle('active', this.settings[key]);
                }
            });
            
            this.saveSettings();
            this.announce(this.getSettingsSummary());
        }

        getSettingsSummary() {
            const active = Object.entries(this.settings)
                .filter(([_, v]) => v)
                .map(([k]) => k.replace(/([A-Z])/g, ' $1').trim());
            
            return active.length > 0 
                ? `Accessibility settings: ${active.join(', ')}` 
                : 'No accessibility settings active';
        }

        injectUI() {
            const html = `
                <button class="a11y-toggle" id="a11yToggle" 
                    aria-label="Open accessibility settings"
                    title="Accessibility Settings">
                    ♿
                </button>
                
                <div class="accessibility-panel" id="a11yPanel" role="dialog" aria-label="Accessibility Settings">
                    <div class="a11y-title">♿ Accessibility</div>
                    
                    <div class="a11y-option">
                        <span class="a11y-option-label">Dyslexia-Friendly Font</span>
                        <div class="a11y-switch" data-a11y="dyslexiaFont" 
                            role="switch" tabindex="0" 
                            aria-checked="false"></div>
                    </div>
                    
                    <div class="a11y-option">
                        <span class="a11y-option-label">High Contrast</span>
                        <div class="a11y-switch" data-a11y="highContrast" 
                            role="switch" tabindex="0" 
                            aria-checked="false"></div>
                    </div>
                    
                    <div class="a11y-option">
                        <span class="a11y-option-label">Reduced Motion</span>
                        <div class="a11y-switch" data-a11y="reducedMotion" 
                            role="switch" tabindex="0" 
                            aria-checked="false"></div>
                    </div>
                    
                    <div class="a11y-option">
                        <span class="a11y-option-label">Large Text</span>
                        <div class="a11y-switch" data-a11y="largeText" 
                            role="switch" tabindex="0" 
                            aria-checked="false"></div>
                    </div>
                    
                    <div class="a11y-option">
                        <span class="a11y-option-label">Keyboard Focus Mode</span>
                        <div class="a11y-switch" data-a11y="keyboardMode" 
                            role="switch" tabindex="0" 
                            aria-checked="false"></div>
                    </div>
                </div>
            `;
            
            document.body.insertAdjacentHTML('beforeend', html);
            
            // Bind events
            document.getElementById('a11yToggle').addEventListener('click', () => this.togglePanel());
            
            document.querySelectorAll('.a11y-switch').forEach(toggle => {
                toggle.addEventListener('click', () => this.toggleSetting(toggle));
                toggle.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.toggleSetting(toggle);
                    }
                });
            });
            
            // Update initial state
            this.applySettings();
        }

        injectSkipLinks() {
            const skipLink = document.createElement('a');
            skipLink.href = '#main-content';
            skipLink.className = 'skip-link';
            skipLink.textContent = 'Skip to main content';
            document.body.insertBefore(skipLink, document.body.firstChild);
            
            const mainContent = document.querySelector('main, .section:first-of-type, #step1');
            if (mainContent) {
                mainContent.id = mainContent.id || 'main-content';
            }
        }

        injectAnnouncer() {
            const announcer = document.createElement('div');
            announcer.id = 'a11yAnnouncer';
            announcer.className = 'a11y-announcer';
            announcer.setAttribute('aria-live', 'polite');
            announcer.setAttribute('aria-atomic', 'true');
            document.body.appendChild(announcer);
        }

        announce(message) {
            const announcer = document.getElementById('a11yAnnouncer');
            if (announcer) {
                announcer.textContent = '';
                setTimeout(() => { announcer.textContent = message; }, 100);
            }
        }

        togglePanel() {
            this.panelVisible = !this.panelVisible;
            const panel = document.getElementById('a11yPanel');
            const toggle = document.getElementById('a11yToggle');
            
            panel.classList.toggle('active', this.panelVisible);
            toggle.setAttribute('aria-expanded', this.panelVisible);
            
            if (this.panelVisible) {
                panel.querySelector('.a11y-switch').focus();
            }
        }

        toggleSetting(toggle) {
            const setting = toggle.dataset.a11y;
            this.settings[setting] = !this.settings[setting];
            
            toggle.classList.toggle('active');
            toggle.setAttribute('aria-checked', this.settings[setting]);
            
            this.applySettings();
            this.announce(`${setting.replace(/([A-Z])/g, ' $1').trim()} ${this.settings[setting] ? 'enabled' : 'disabled'}`);
        }

        setupKeyboardNavigation() {
            // Tab trap for modals
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.panelVisible) {
                    this.togglePanel();
                    document.getElementById('a11yToggle').focus();
                }
            });
            
            // Focus visible detection
            document.body.addEventListener('mousedown', () => {
                document.body.classList.remove('keyboard-mode');
            });
            
            document.body.addEventListener('keydown', (e) => {
                if (e.key === 'Tab') {
                    document.body.classList.add('keyboard-mode');
                }
            });
        }

        // Public API
        enable(setting) {
            if (setting in this.settings) {
                this.settings[setting] = true;
                this.applySettings();
            }
        }

        disable(setting) {
            if (setting in this.settings) {
                this.settings[setting] = false;
                this.applySettings();
            }
        }

        getSettings() {
            return { ...this.settings };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.a11y = new AccessibilityManager());
    } else {
        window.a11y = new AccessibilityManager();
    }
})();
