/**
 * PREDICTOR.JS - Text Prediction Simulator
 * Simulates how LLMs predict next words with probability distributions
 * Production-refined: animated bars, temperature explanation, deterministic output
 */

(function() {
    'use strict';

    class Predictor {
        constructor() {
            this.input = null;
            this.output = null;
            this.tempSlider = null;
            this.tempValue = null;
            this.tempExplanation = null;
            this.debounceTimer = null;
            this.DEBOUNCE_MS = 300;
            this.MAX_INPUT_LENGTH = 200;

            // Deterministic prediction database
            this.predictionDB = {
                'the': [
                    { word: 'cat', base: 0.20 },
                    { word: 'dog', base: 0.15 },
                    { word: 'world', base: 0.12 },
                    { word: 'best', base: 0.10 },
                    { word: 'first', base: 0.08 }
                ],
                'the cat': [
                    { word: 'sat', base: 0.30 },
                    { word: 'is', base: 0.20 },
                    { word: 'was', base: 0.15 },
                    { word: 'ran', base: 0.12 },
                    { word: 'jumped', base: 0.08 }
                ],
                'the cat sat': [
                    { word: 'on', base: 0.45 },
                    { word: 'down', base: 0.20 },
                    { word: 'quietly', base: 0.12 },
                    { word: 'beside', base: 0.08 },
                    { word: 'near', base: 0.05 }
                ],
                'the cat sat on': [
                    { word: 'the', base: 0.50 },
                    { word: 'a', base: 0.20 },
                    { word: 'my', base: 0.10 },
                    { word: 'his', base: 0.08 },
                    { word: 'her', base: 0.05 }
                ],
                'the cat sat on the': [
                    { word: 'mat', base: 0.40 },
                    { word: 'floor', base: 0.18 },
                    { word: 'bed', base: 0.12 },
                    { word: 'table', base: 0.08 },
                    { word: 'roof', base: 0.05 }
                ],
                'i': [
                    { word: 'am', base: 0.25 },
                    { word: 'think', base: 0.20 },
                    { word: 'want', base: 0.15 },
                    { word: 'have', base: 0.12 },
                    { word: 'love', base: 0.08 }
                ],
                'i think': [
                    { word: 'that', base: 0.30 },
                    { word: 'so', base: 0.20 },
                    { word: 'about', base: 0.15 },
                    { word: 'we', base: 0.10 },
                    { word: 'it', base: 0.08 }
                ],
                'how': [
                    { word: 'are', base: 0.25 },
                    { word: 'do', base: 0.20 },
                    { word: 'does', base: 0.15 },
                    { word: 'can', base: 0.12 },
                    { word: 'much', base: 0.10 }
                ],
                'artificial': [
                    { word: 'intelligence', base: 0.60 },
                    { word: 'neural', base: 0.10 },
                    { word: 'general', base: 0.08 },
                    { word: 'life', base: 0.05 },
                    { word: 'light', base: 0.03 }
                ],
                'machine': [
                    { word: 'learning', base: 0.50 },
                    { word: 'vision', base: 0.12 },
                    { word: 'translation', base: 0.08 },
                    { word: 'intelligence', base: 0.06 },
                    { word: 'code', base: 0.04 }
                ],
                'neural': [
                    { word: 'network', base: 0.55 },
                    { word: 'networks', base: 0.15 },
                    { word: 'pathways', base: 0.08 },
                    { word: 'connections', base: 0.05 },
                    { word: 'architecture', base: 0.04 }
                ],
                'deep': [
                    { word: 'learning', base: 0.45 },
                    { word: 'neural', base: 0.12 },
                    { word: 'dive', base: 0.10 },
                    { word: 'understanding', base: 0.06 },
                    { word: 'breath', base: 0.05 }
                ],
                'natural': [
                    { word: 'language', base: 0.40 },
                    { word: 'processing', base: 0.15 },
                    { word: 'selection', base: 0.10 },
                    { word: 'beauty', base: 0.06 },
                    { word: 'world', base: 0.05 }
                ]
            };

            // Default fallback predictions
            this.fallbackPredictions = [
                { word: 'the', base: 0.15 },
                { word: 'is', base: 0.12 },
                { word: 'a', base: 0.10 },
                { word: 'to', base: 0.08 },
                { word: 'and', base: 0.06 }
            ];

            this.init();
        }

        init() {
            this.cacheDOM();
            if (!this.input || !this.output) {
                console.warn('⚠️ Predictor: Required DOM elements not found');
                return;
            }
            this.bindEvents();
            this.injectStyles();
            this.injectInfoTooltip();
            // Predict with default text
            if (this.input.value) {
                this.predict(this.input.value);
            }
            console.log('✅ Predictor initialized');
        }

        cacheDOM() {
            this.input = document.getElementById('predictInput');
            this.output = document.getElementById('predictionResults');
            this.tempSlider = document.getElementById('tempSlider');
            this.tempValue = document.getElementById('tempValue');
        }

        bindEvents() {
            this.input.addEventListener('input', () => {
                if (this.input.value.length > this.MAX_INPUT_LENGTH) {
                    this.input.value = this.input.value.substring(0, this.MAX_INPUT_LENGTH);
                }
                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => {
                    this.predict(this.input.value);
                }, this.DEBOUNCE_MS);
            });

            if (this.tempSlider) {
                this.tempSlider.addEventListener('input', () => {
                    const temp = parseFloat(this.tempSlider.value);
                    if (this.tempValue) {
                        this.tempValue.textContent = temp.toFixed(1);
                    }
                    this.updateTempExplanation(temp);
                    // Re-predict with new temperature
                    this.predict(this.input.value);
                });
            }
        }

        injectStyles() {
            if (document.getElementById('predictor-refined-styles')) return;
            const style = document.createElement('style');
            style.id = 'predictor-refined-styles';
            style.textContent = `
                .pred-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 10px;
                    padding: 10px 14px;
                    background: var(--color-surface);
                    border-radius: 10px;
                    box-shadow: var(--shadow-neuro-1);
                    transition: transform 0.2s ease, box-shadow 0.2s ease;
                    position: relative;
                    overflow: hidden;
                }
                .pred-item:hover {
                    transform: translateX(4px);
                    box-shadow: var(--shadow-neuro-2);
                }
                .pred-item.selected {
                    border-left: 3px solid var(--color-accent-primary);
                    box-shadow: var(--shadow-neuro-2), var(--shadow-glow);
                }
                .pred-item.selected .pred-word::after {
                    content: '← sampled';
                    font-size: 9px;
                    color: var(--color-accent-primary);
                    margin-left: 6px;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                .pred-rank {
                    width: 22px;
                    height: 22px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                    background: var(--color-bg-secondary);
                    color: var(--color-text-tertiary);
                    font-size: 11px;
                    font-weight: 700;
                    flex-shrink: 0;
                }
                .pred-word {
                    min-width: 90px;
                    font-weight: 600;
                    font-size: 14px;
                    color: var(--color-text-primary);
                }
                .pred-bar-wrap {
                    flex: 1;
                    height: 22px;
                    background: var(--color-bg-primary);
                    border-radius: 6px;
                    box-shadow: var(--shadow-neuro-inset);
                    overflow: hidden;
                    position: relative;
                }
                .pred-bar-fill {
                    height: 100%;
                    background: var(--color-accent-gradient);
                    border-radius: 6px;
                    transition: width 0.6s cubic-bezier(0.23, 1, 0.32, 1);
                    width: 0%;
                }
                .pred-pct {
                    min-width: 50px;
                    text-align: right;
                    font-weight: 600;
                    font-size: 13px;
                    color: var(--color-accent-primary);
                    font-variant-numeric: tabular-nums;
                }
                .temp-explanation {
                    margin-top: 12px;
                    padding: 12px 16px;
                    background: var(--color-surface);
                    border-radius: 10px;
                    border-left: 3px solid var(--color-accent-primary);
                    font-size: 13px;
                    line-height: 1.6;
                    color: var(--color-text-secondary);
                    transition: all 0.3s ease;
                }
                .temp-explanation strong {
                    color: var(--color-text-primary);
                }
                .pred-info-tooltip {
                    margin-top: 16px;
                    padding: 12px 16px;
                    background: rgba(59, 130, 246, 0.08);
                    border: 1px solid rgba(59, 130, 246, 0.2);
                    border-radius: 10px;
                    font-size: 12px;
                    line-height: 1.6;
                    color: var(--color-text-secondary);
                }
                .pred-info-tooltip strong { color: var(--color-info); }
                .pred-empty {
                    text-align: center;
                    color: var(--color-text-tertiary);
                    font-style: italic;
                    padding: 24px;
                    font-size: 14px;
                }
            `;
            document.head.appendChild(style);
        }

        injectInfoTooltip() {
            // Add temperature explanation area
            const tempControl = this.tempSlider?.closest('.temperature-control');
            if (tempControl && !document.getElementById('tempExplanation')) {
                const explDiv = document.createElement('div');
                explDiv.className = 'temp-explanation';
                explDiv.id = 'tempExplanation';
                tempControl.insertAdjacentElement('afterend', explDiv);
                this.tempExplanation = explDiv;
                this.updateTempExplanation(parseFloat(this.tempSlider?.value || '1.0'));
            }

            // Add "how it works" info
            if (this.output && !document.getElementById('predInfoTooltip')) {
                const info = document.createElement('div');
                info.className = 'pred-info-tooltip';
                info.id = 'predInfoTooltip';
                info.innerHTML = `
                    <strong>💡 How it works:</strong> The model assigns a probability to every word 
                    in its vocabulary. <strong>Temperature</strong> controls randomness — low values 
                    make the model pick the most likely word, high values spread probability more evenly 
                    across alternatives.
                `;
                this.output.insertAdjacentElement('afterend', info);
            }
        }

        /**
         * Temperature explanation text
         */
        updateTempExplanation(temp) {
            if (!this.tempExplanation) return;

            let text = '';
            if (temp < 0.3) {
                text = `<strong>Temperature ${temp.toFixed(1)}</strong> — Almost deterministic. The model strongly favors the highest-probability word. Output is very predictable and repetitive.`;
            } else if (temp < 0.7) {
                text = `<strong>Temperature ${temp.toFixed(1)}</strong> — Conservative. The model mostly picks likely words but allows occasional variation. Good for factual tasks.`;
            } else if (temp <= 1.0) {
                text = `<strong>Temperature ${temp.toFixed(1)}</strong> — Balanced. Probabilities are used as-is. This is the default — a natural mix of predictability and diversity.`;
            } else if (temp <= 1.5) {
                text = `<strong>Temperature ${temp.toFixed(1)}</strong> — Creative. Probabilities are flattened, making less-likely words more probable. Good for brainstorming and creative writing.`;
            } else {
                text = `<strong>Temperature ${temp.toFixed(1)}</strong> — Very random. Probability distribution is nearly uniform. Output becomes unpredictable and potentially incoherent.`;
            }

            this.tempExplanation.innerHTML = text;
        }

        /**
         * Main prediction logic
         */
        predict(text) {
            if (!text || !text.trim()) {
                this.renderEmpty();
                return;
            }

            const cleanText = text.trim().toLowerCase();
            const temp = parseFloat(this.tempSlider?.value || '1.0');

            // Look up predictions
            let predictions = this.lookupPredictions(cleanText);
            
            // Apply temperature scaling
            predictions = this.applyTemperature(predictions, temp);

            // Sort by probability (descending)
            predictions.sort((a, b) => b.prob - a.prob);

            // Determine which word would be "sampled" (deterministic for same input)
            const selectedIdx = this.deterministicSample(predictions, cleanText, temp);

            this.renderPredictions(predictions, selectedIdx);
        }

        /**
         * Look up predictions from database
         */
        lookupPredictions(text) {
            // Try progressively shorter suffixes
            const words = text.split(/\s+/);
            for (let len = words.length; len >= 1; len--) {
                const key = words.slice(-len).join(' ');
                if (this.predictionDB[key]) {
                    return this.predictionDB[key].map(p => ({ ...p }));
                }
            }

            // Try last word only
            const lastWord = words[words.length - 1];
            if (this.predictionDB[lastWord]) {
                return this.predictionDB[lastWord].map(p => ({ ...p }));
            }

            return this.fallbackPredictions.map(p => ({ ...p }));
        }

        /**
         * Apply temperature scaling to probabilities
         * Temperature < 1: sharpen distribution (more confident)
         * Temperature > 1: flatten distribution (more random)
         */
        applyTemperature(predictions, temperature) {
            const t = Math.max(0.1, temperature);

            // Apply temperature: p_i = exp(log(p_i) / T) / sum(exp(log(p_j) / T))
            const logits = predictions.map(p => Math.log(Math.max(p.base, 1e-10)) / t);
            const maxLogit = Math.max(...logits);
            const expLogits = logits.map(l => Math.exp(l - maxLogit));
            const sumExp = expLogits.reduce((a, b) => a + b, 0);

            return predictions.map((p, i) => ({
                ...p,
                prob: expLogits[i] / sumExp
            }));
        }

        /**
         * Deterministic sampling — same input + same temperature = same result
         * Uses a simple hash-based selection for reproducibility
         */
        deterministicSample(predictions, text, temp) {
            // Simple string hash
            let hash = 0;
            for (let i = 0; i < text.length; i++) {
                hash = ((hash << 5) - hash) + text.charCodeAt(i);
                hash |= 0;
            }
            hash = Math.abs(hash);

            if (temp < 0.5) {
                // Low temperature: always pick top prediction
                return 0;
            }

            // Use hash to deterministically select from top candidates
            const topN = Math.min(3, predictions.length);
            return hash % topN;
        }

        renderPredictions(predictions, selectedIdx) {
            if (!this.output) return;
            this.output.innerHTML = '';

            predictions.forEach((pred, i) => {
                const item = document.createElement('div');
                item.className = 'pred-item' + (i === selectedIdx ? ' selected' : '');

                const pctText = (pred.prob * 100).toFixed(1) + '%';

                item.innerHTML = `
                    <span class="pred-rank">${i + 1}</span>
                    <span class="pred-word">${this.escapeHTML(pred.word)}</span>
                    <div class="pred-bar-wrap">
                        <div class="pred-bar-fill" data-width="${pred.prob * 100}"></div>
                    </div>
                    <span class="pred-pct">${pctText}</span>
                `;

                this.output.appendChild(item);

                // Animate bar fill
                requestAnimationFrame(() => {
                    const fill = item.querySelector('.pred-bar-fill');
                    if (fill) {
                        setTimeout(() => {
                            fill.style.width = fill.dataset.width + '%';
                        }, i * 80);
                    }
                });
            });
        }

        renderEmpty() {
            if (!this.output) return;
            this.output.innerHTML = '<div class="pred-empty">Type a phrase above to see predictions...</div>';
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
            window.predictor = new Predictor();
        });
    } else {
        window.predictor = new Predictor();
    }
})();
