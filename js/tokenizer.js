/**
 * TOKENIZER.JS - Interactive Tokenization Demo
 * Simulates how LLMs break down text into tokens (subword units)
 * Production-refined: subword highlighting, indices, step-by-step, error-safe
 */

(function() {
    'use strict';

    class Tokenizer {
        constructor() {
            this.input = null;
            this.output = null;
            this.countDisplay = null;
            this.stepToggle = null;
            this.stepMode = false;
            this.currentStep = 0;
            this.currentTokens = [];
            this.debounceTimer = null;
            this.DEBOUNCE_MS = 250;
            this.MAX_INPUT_LENGTH = 500;

            // Subword vocabulary (simplified BPE-like rules)
            this.subwordRules = [
                { pattern: /ing\b/g, type: 'suffix' },
                { pattern: /tion\b/g, type: 'suffix' },
                { pattern: /ment\b/g, type: 'suffix' },
                { pattern: /ness\b/g, type: 'suffix' },
                { pattern: /able\b/g, type: 'suffix' },
                { pattern: /ful\b/g, type: 'suffix' },
                { pattern: /less\b/g, type: 'suffix' },
                { pattern: /ous\b/g, type: 'suffix' },
                { pattern: /ly\b/g, type: 'suffix' },
                { pattern: /ed\b/g, type: 'suffix' },
                { pattern: /er\b/g, type: 'suffix' },
                { pattern: /est\b/g, type: 'suffix' },
                { pattern: /\bun/g, type: 'prefix' },
                { pattern: /\bre/g, type: 'prefix' },
                { pattern: /\bpre/g, type: 'prefix' },
                { pattern: /\bdis/g, type: 'prefix' },
            ];

            // Color palette for token types
            this.tokenColors = {
                standalone: { bg: 'rgba(79, 70, 229, 0.15)', border: 'rgba(79, 70, 229, 0.4)' },
                prefix:     { bg: 'rgba(236, 72, 153, 0.15)', border: 'rgba(236, 72, 153, 0.4)' },
                suffix:     { bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.4)' },
                root:       { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)' },
                punct:      { bg: 'rgba(107, 114, 128, 0.15)', border: 'rgba(107, 114, 128, 0.4)' },
                space:      { bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(59, 130, 246, 0.2)' },
            };

            this.init();
        }

        init() {
            this.cacheDOM();
            if (!this.input || !this.output) {
                console.warn('⚠️ Tokenizer: Required DOM elements not found');
                return;
            }
            this.bindEvents();
            this.injectStyles();
            this.injectControls();
            // Run with default placeholder text
            const defaultText = this.input.placeholder || 'The cat sat on the mat';
            if (!this.input.value) {
                this.input.value = defaultText;
            }
            this.tokenize(this.input.value);
            console.log('✅ Tokenizer initialized');
        }

        cacheDOM() {
            this.input = document.getElementById('tokenInput');
            this.output = document.getElementById('tokenOutput');
        }

        bindEvents() {
            this.input.addEventListener('input', () => {
                // Enforce max length
                if (this.input.value.length > this.MAX_INPUT_LENGTH) {
                    this.input.value = this.input.value.substring(0, this.MAX_INPUT_LENGTH);
                }
                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => {
                    this.currentStep = 0;
                    this.tokenize(this.input.value);
                }, this.DEBOUNCE_MS);
            });

            // Prevent pasting extremely long text
            this.input.addEventListener('paste', (e) => {
                setTimeout(() => {
                    if (this.input.value.length > this.MAX_INPUT_LENGTH) {
                        this.input.value = this.input.value.substring(0, this.MAX_INPUT_LENGTH);
                    }
                }, 0);
            });
        }

        injectStyles() {
            if (document.getElementById('tokenizer-refined-styles')) return;
            const style = document.createElement('style');
            style.id = 'tokenizer-refined-styles';
            style.textContent = `
                .tokenizer-controls {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 16px;
                    flex-wrap: wrap;
                }
                .token-count {
                    font-size: 13px;
                    color: var(--color-text-tertiary);
                    font-weight: 500;
                }
                .token-count strong {
                    color: var(--color-accent-primary);
                    font-size: 15px;
                }
                .step-toggle {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 13px;
                    color: var(--color-text-secondary);
                    cursor: pointer;
                    user-select: none;
                }
                .step-toggle input[type="checkbox"] {
                    width: 16px;
                    height: 16px;
                    accent-color: var(--color-accent-primary);
                    cursor: pointer;
                }
                .step-btn {
                    padding: 6px 16px;
                    border-radius: 8px;
                    background: var(--color-accent-gradient);
                    color: white;
                    border: none;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: opacity 0.2s ease, transform 0.15s ease;
                }
                .step-btn:hover { opacity: 0.9; transform: translateY(-1px); }
                .step-btn:active { transform: scale(0.97); }
                .step-btn:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
                .token-chip {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 12px;
                    border-radius: 8px;
                    font-family: 'Courier New', monospace;
                    font-size: 14px;
                    font-weight: 500;
                    color: var(--color-text-primary);
                    border: 1px solid transparent;
                    position: relative;
                    opacity: 0;
                    transform: translateY(8px) scale(0.95);
                    transition: opacity 0.3s ease, transform 0.3s ease, 
                                box-shadow 0.2s ease, border-color 0.2s ease;
                    cursor: default;
                }
                .token-chip.visible {
                    opacity: 1;
                    transform: translateY(0) scale(1);
                }
                .token-chip:hover {
                    box-shadow: var(--shadow-neuro-2);
                    transform: translateY(-2px) scale(1.02);
                }
                .token-index {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 18px;
                    height: 18px;
                    border-radius: 50%;
                    background: var(--color-accent-gradient);
                    color: white;
                    font-size: 9px;
                    font-weight: 700;
                    flex-shrink: 0;
                }
                .token-type-label {
                    font-size: 9px;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    opacity: 0.6;
                    font-weight: 600;
                }
                .token-legend {
                    display: flex;
                    gap: 12px;
                    flex-wrap: wrap;
                    margin-top: 16px;
                    padding-top: 12px;
                    border-top: 1px solid rgba(255,255,255,0.05);
                }
                .legend-item {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    font-size: 11px;
                    color: var(--color-text-tertiary);
                }
                .legend-swatch {
                    width: 12px;
                    height: 12px;
                    border-radius: 3px;
                    border: 1px solid;
                }
            `;
            document.head.appendChild(style);
        }

        injectControls() {
            const controlsHTML = `
                <div class="tokenizer-controls" id="tokenizerControls">
                    <span class="token-count" id="tokenCount">Tokens: <strong>0</strong></span>
                    <label class="step-toggle">
                        <input type="checkbox" id="stepModeToggle">
                        Step-by-step
                    </label>
                    <button class="step-btn" id="stepNextBtn" style="display:none">Next Token →</button>
                </div>
            `;
            this.output.insertAdjacentHTML('beforebegin', controlsHTML);

            this.countDisplay = document.getElementById('tokenCount');
            this.stepToggle = document.getElementById('stepModeToggle');
            this.stepNextBtn = document.getElementById('stepNextBtn');

            this.stepToggle.addEventListener('change', (e) => {
                this.stepMode = e.target.checked;
                this.stepNextBtn.style.display = this.stepMode ? 'inline-block' : 'none';
                this.currentStep = 0;
                this.tokenize(this.input.value);
            });

            this.stepNextBtn.addEventListener('click', () => {
                if (this.currentStep < this.currentTokens.length) {
                    this.currentStep++;
                    this.renderTokens();
                }
                // Disable button when all tokens shown
                this.stepNextBtn.disabled = this.currentStep >= this.currentTokens.length;
            });
        }

        /**
         * Main tokenization logic - splits text into subword units
         */
        tokenize(text) {
            if (!text || !text.trim()) {
                this.currentTokens = [];
                this.renderTokens();
                return;
            }

            // Sanitize input
            const cleanText = text.replace(/[<>]/g, '').trim();
            if (!cleanText) {
                this.currentTokens = [];
                this.renderTokens();
                return;
            }

            const tokens = [];

            // Split into words + punctuation
            const rawParts = cleanText.match(/[\w']+|[^\w\s]|\s+/g) || [];

            rawParts.forEach(part => {
                if (/^\s+$/.test(part)) {
                    tokens.push({ text: '▁', type: 'space', display: '⎵' });
                    return;
                }

                if (/^[^\w]$/.test(part)) {
                    tokens.push({ text: part, type: 'punct', display: part });
                    return;
                }

                // Attempt subword decomposition
                const subwords = this.decomposeWord(part);
                subwords.forEach(sw => tokens.push(sw));
            });

            this.currentTokens = tokens;

            if (this.stepMode) {
                this.currentStep = 0;
                if (this.stepNextBtn) {
                    this.stepNextBtn.disabled = false;
                }
            } else {
                this.currentStep = tokens.length;
            }

            this.renderTokens();
        }

        /**
         * Decompose a word into subword units (simplified BPE simulation)
         */
        decomposeWord(word) {
            if (word.length <= 2) {
                return [{ text: word, type: 'standalone', display: word }];
            }

            const subwords = [];
            let remaining = word;
            let hasPrefix = false;
            let hasSuffix = false;

            // Check for prefix
            for (const rule of this.subwordRules) {
                if (rule.type !== 'prefix') continue;
                const prefixMatch = remaining.match(new RegExp(`^${rule.pattern.source}`));
                if (prefixMatch && remaining.length > prefixMatch[0].length + 1) {
                    subwords.push({ text: prefixMatch[0], type: 'prefix', display: prefixMatch[0] + '·' });
                    remaining = remaining.substring(prefixMatch[0].length);
                    hasPrefix = true;
                    break;
                }
            }

            // Check for suffix
            for (const rule of this.subwordRules) {
                if (rule.type !== 'suffix') continue;
                const suffixMatch = remaining.match(new RegExp(`${rule.pattern.source}$`));
                if (suffixMatch && remaining.length > suffixMatch[0].length + 1) {
                    const root = remaining.substring(0, remaining.length - suffixMatch[0].length);
                    subwords.push({ text: root, type: hasPrefix ? 'root' : 'root', display: root });
                    subwords.push({ text: suffixMatch[0], type: 'suffix', display: '·' + suffixMatch[0] });
                    remaining = '';
                    hasSuffix = true;
                    break;
                }
            }

            // If we have remaining text (no suffix found), add as root/standalone
            if (remaining) {
                subwords.push({ 
                    text: remaining, 
                    type: hasPrefix ? 'root' : 'standalone', 
                    display: remaining 
                });
            }

            return subwords;
        }

        /**
         * Render tokens to the output container
         */
        renderTokens() {
            if (!this.output) return;

            const visibleCount = this.stepMode ? this.currentStep : this.currentTokens.length;

            // Update count
            if (this.countDisplay) {
                this.countDisplay.innerHTML = `Tokens: <strong>${this.currentTokens.length}</strong>`;
            }

            // Build token chips
            this.output.innerHTML = '';

            if (this.currentTokens.length === 0) {
                this.output.innerHTML = '<span style="color: var(--color-text-tertiary); font-style: italic;">Type something above to see tokenization...</span>';
                return;
            }

            this.currentTokens.forEach((token, i) => {
                const chip = document.createElement('div');
                chip.className = 'token-chip';
                
                const colors = this.tokenColors[token.type] || this.tokenColors.standalone;
                chip.style.backgroundColor = colors.bg;
                chip.style.borderColor = colors.border;

                chip.innerHTML = `
                    <span class="token-index">${i}</span>
                    <span>${this.escapeHTML(token.display)}</span>
                    <span class="token-type-label">${token.type}</span>
                `;

                chip.title = `Token ${i}: "${token.text}" (${token.type})`;

                this.output.appendChild(chip);

                // Staggered animation
                if (i < visibleCount) {
                    requestAnimationFrame(() => {
                        setTimeout(() => {
                            chip.classList.add('visible');
                        }, i * 50);
                    });
                }
            });

            // Add legend
            this.renderLegend();
        }

        renderLegend() {
            const types = [...new Set(this.currentTokens.map(t => t.type))];
            if (types.length <= 1) return;

            const legend = document.createElement('div');
            legend.className = 'token-legend';

            const labels = {
                standalone: 'Full word',
                prefix: 'Prefix',
                suffix: 'Suffix',
                root: 'Root',
                punct: 'Punctuation',
                space: 'Space'
            };

            types.forEach(type => {
                const colors = this.tokenColors[type];
                const item = document.createElement('div');
                item.className = 'legend-item';
                item.innerHTML = `
                    <span class="legend-swatch" style="background:${colors.bg};border-color:${colors.border}"></span>
                    ${labels[type] || type}
                `;
                legend.appendChild(item);
            });

            this.output.appendChild(legend);
        }

        escapeHTML(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }

        destroy() {
            clearTimeout(this.debounceTimer);
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.tokenizer = new Tokenizer();
        });
    } else {
        window.tokenizer = new Tokenizer();
    }
})();
