/**
 * CONTEXT-WINDOW.JS - Context Window Visualization
 * Interactive demo showing how LLMs see limited text through a sliding window
 */

(function() {
    'use strict';

    class ContextWindowViz {
        constructor() {
            this.container = null;
            this.contextSize = 6;
            this.maxContextSize = 12;
            this.scrollPos = 0;

            // Sample text representing a conversation
            this.tokens = [
                'Once', 'upon', 'a', 'time,', 'there', 'was', 'a', 'brave',
                'cat', 'who', 'loved', 'to', 'explore', 'the', 'vast', 'world.',
                'One', 'day,', 'the', 'cat', 'found', 'a', 'mysterious', 'map',
                'that', 'led', 'to', 'a', 'treasure', 'hidden', 'deep', 'in',
                'the', 'ancient', 'forest.', 'The', 'journey', 'was', 'long',
                'and', 'dangerous,', 'but', 'the', 'cat', 'pressed', 'on.'
            ];

            this.init();
        }

        init() {
            this.container = document.getElementById('contextViz');
            if (!this.container) {
                console.warn('⚠️ ContextWindowViz: Container not found');
                return;
            }
            this.injectStyles();
            this.buildUI();
            this.bindEvents();
            this.render();
            console.log('✅ Context Window Visualization initialized');
        }

        injectStyles() {
            if (document.getElementById('context-window-styles')) return;
            const s = document.createElement('style');
            s.id = 'context-window-styles';
            s.textContent = `
                .ctx-wrapper { display: flex; flex-direction: column; gap: 18px; align-items: center; }
                .ctx-controls { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; justify-content: center; }
                .ctx-control-group { display: flex; align-items: center; gap: 8px; }
                .ctx-control-group label {
                    font-size: 13px; font-weight: 600; color: var(--color-text-secondary); white-space: nowrap;
                }
                .ctx-control-group input[type="range"] { width: 120px; accent-color: var(--color-accent-primary); }
                .ctx-value {
                    font-weight: 700; color: var(--color-accent-primary); min-width: 50px; font-size: 14px;
                }
                .ctx-scroll-wrap {
                    width: 100%; max-width: 700px; overflow-x: auto; padding: 16px 0;
                    scrollbar-width: thin; scrollbar-color: var(--color-accent-primary) transparent;
                }
                .ctx-tokens {
                    display: flex; gap: 6px; padding: 10px 16px; min-width: max-content;
                    position: relative;
                }
                .ctx-token {
                    padding: 8px 12px; border-radius: 8px; font-size: 13px; font-weight: 500;
                    white-space: nowrap; transition: all 0.3s ease; border: 1px solid transparent;
                    position: relative;
                }
                .ctx-token.visible {
                    background: rgba(79, 70, 229, 0.15); border-color: rgba(79, 70, 229, 0.4);
                    color: var(--color-text-primary); box-shadow: 0 0 8px rgba(79, 70, 229, 0.15);
                }
                .ctx-token.hidden {
                    background: rgba(255, 255, 255, 0.03); border-color: rgba(255,255,255,0.05);
                    color: var(--color-text-tertiary); opacity: 0.4;
                }
                .ctx-token.future {
                    background: rgba(255, 255, 255, 0.03); border-color: rgba(255,255,255,0.05);
                    color: var(--color-text-tertiary); opacity: 0.25;
                    font-style: italic;
                }
                .ctx-window-bracket {
                    position: absolute; top: -4px; height: calc(100% + 8px);
                    border: 2px solid var(--color-accent-primary);
                    border-radius: 10px; pointer-events: none;
                    transition: left 0.3s ease, width 0.3s ease;
                    background: rgba(79, 70, 229, 0.04);
                }
                .ctx-bracket-label {
                    position: absolute; top: -20px; left: 50%; transform: translateX(-50%);
                    font-size: 10px; font-weight: 700; color: var(--color-accent-primary);
                    text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap;
                }
                .ctx-stats {
                    display: flex; gap: 24px; flex-wrap: wrap; justify-content: center;
                }
                .ctx-stat {
                    text-align: center; padding: 12px 20px; background: var(--color-surface);
                    border-radius: 10px; box-shadow: var(--shadow-neuro-1); min-width: 100px;
                }
                .ctx-stat-value {
                    font-size: 22px; font-weight: 800; color: var(--color-accent-primary);
                    font-variant-numeric: tabular-nums;
                }
                .ctx-stat-label { font-size: 11px; color: var(--color-text-tertiary); margin-top: 4px; }
                .ctx-explanation {
                    padding: 14px 18px; background: var(--color-surface); border-radius: 10px;
                    border-left: 3px solid var(--color-accent-primary); font-size: 13px;
                    line-height: 1.7; color: var(--color-text-secondary); max-width: 600px; text-align: left;
                }
                .ctx-explanation strong { color: var(--color-text-primary); }
                .ctx-scroll-hint {
                    font-size: 11px; color: var(--color-text-tertiary); text-align: center;
                }
                .ctx-nav { display: flex; gap: 8px; }
                .ctx-nav-btn {
                    width: 36px; height: 36px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.15);
                    background: var(--color-surface); color: var(--color-text-secondary);
                    font-size: 16px; cursor: pointer; display: flex; align-items: center;
                    justify-content: center; transition: all 0.2s ease;
                }
                .ctx-nav-btn:hover { border-color: var(--color-accent-primary); color: var(--color-text-primary); }
                .ctx-nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
                .ctx-models {
                    display: flex; gap: 10px; flex-wrap: wrap; justify-content: center;
                }
                .ctx-model-btn {
                    padding: 5px 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1);
                    background: var(--color-surface); color: var(--color-text-tertiary);
                    font-size: 11px; cursor: pointer; transition: all 0.2s ease;
                }
                .ctx-model-btn:hover { border-color: var(--color-accent-primary); color: var(--color-text-primary); }
                .ctx-model-btn.active { background: var(--color-accent-primary); color: white; border-color: var(--color-accent-primary); }
            `;
            document.head.appendChild(s);
        }

        buildUI() {
            this.container.innerHTML = `
                <div class="ctx-wrapper">
                    <div class="ctx-controls">
                        <div class="ctx-control-group">
                            <label>Context Size:</label>
                            <input type="range" id="ctxSizeSlider" min="2" max="${this.maxContextSize}" value="${this.contextSize}" step="1">
                            <span class="ctx-value" id="ctxSizeValue">${this.contextSize} tokens</span>
                        </div>
                        <div class="ctx-nav">
                            <button class="ctx-nav-btn" id="ctxPrev" title="Scroll left">←</button>
                            <button class="ctx-nav-btn" id="ctxNext" title="Scroll right">→</button>
                        </div>
                    </div>

                    <div class="ctx-models">
                        <span style="font-size:11px;color:var(--color-text-tertiary)">Presets:</span>
                        <button class="ctx-model-btn" data-size="4">GPT-2 (small)</button>
                        <button class="ctx-model-btn active" data-size="6">GPT-3</button>
                        <button class="ctx-model-btn" data-size="8">GPT-4</button>
                        <button class="ctx-model-btn" data-size="12">Claude/Gemini</button>
                    </div>

                    <div class="ctx-scroll-wrap">
                        <div class="ctx-tokens" id="ctxTokens"></div>
                    </div>
                    <p class="ctx-scroll-hint">← Scroll or use arrows to move the window →</p>

                    <div class="ctx-stats" id="ctxStats"></div>
                    <div class="ctx-explanation" id="ctxExplanation"></div>
                </div>
            `;
        }

        bindEvents() {
            document.getElementById('ctxSizeSlider')?.addEventListener('input', (e) => {
                this.contextSize = parseInt(e.target.value);
                document.getElementById('ctxSizeValue').textContent = this.contextSize + ' tokens';
                // Update model presets
                document.querySelectorAll('.ctx-model-btn').forEach(b => {
                    b.classList.toggle('active', parseInt(b.dataset.size) === this.contextSize);
                });
                this.scrollPos = Math.min(this.scrollPos, Math.max(0, this.tokens.length - this.contextSize));
                this.render();
            });

            document.getElementById('ctxPrev')?.addEventListener('click', () => {
                this.scrollPos = Math.max(0, this.scrollPos - 1);
                this.render();
            });

            document.getElementById('ctxNext')?.addEventListener('click', () => {
                this.scrollPos = Math.min(this.tokens.length - this.contextSize, this.scrollPos + 1);
                this.render();
            });

            // Model presets
            this.container.addEventListener('click', (e) => {
                const btn = e.target.closest('.ctx-model-btn');
                if (!btn) return;
                this.contextSize = parseInt(btn.dataset.size);
                document.getElementById('ctxSizeSlider').value = this.contextSize;
                document.getElementById('ctxSizeValue').textContent = this.contextSize + ' tokens';
                document.querySelectorAll('.ctx-model-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.scrollPos = Math.min(this.scrollPos, Math.max(0, this.tokens.length - this.contextSize));
                this.render();
            });

            // Keyboard navigation
            document.addEventListener('keydown', (e) => {
                if (!this.isInViewport()) return;
                if (e.key === 'ArrowLeft') { this.scrollPos = Math.max(0, this.scrollPos - 1); this.render(); }
                if (e.key === 'ArrowRight') { this.scrollPos = Math.min(this.tokens.length - this.contextSize, this.scrollPos + 1); this.render(); }
            });
        }

        isInViewport() {
            if (!this.container) return false;
            const rect = this.container.getBoundingClientRect();
            return rect.top < window.innerHeight && rect.bottom > 0;
        }

        render() {
            const tokenContainer = document.getElementById('ctxTokens');
            if (!tokenContainer) return;

            const windowStart = this.scrollPos;
            const windowEnd = windowStart + this.contextSize;

            // Build tokens
            tokenContainer.innerHTML = '';

            // Create bracket overlay
            const bracket = document.createElement('div');
            bracket.className = 'ctx-window-bracket';
            bracket.innerHTML = '<span class="ctx-bracket-label">Context Window</span>';

            this.tokens.forEach((token, i) => {
                const el = document.createElement('span');
                el.className = 'ctx-token';

                if (i >= windowStart && i < windowEnd) {
                    el.classList.add('visible');
                } else if (i < windowStart) {
                    el.classList.add('hidden');
                } else {
                    el.classList.add('future');
                }

                el.textContent = token;
                tokenContainer.appendChild(el);
            });

            tokenContainer.appendChild(bracket);

            // Position bracket after render
            requestAnimationFrame(() => {
                const tokens = tokenContainer.querySelectorAll('.ctx-token');
                if (tokens[windowStart] && tokens[windowEnd - 1]) {
                    const startRect = tokens[windowStart].getBoundingClientRect();
                    const endRect = tokens[windowEnd - 1].getBoundingClientRect();
                    const containerRect = tokenContainer.getBoundingClientRect();

                    bracket.style.left = (startRect.left - containerRect.left - 4) + 'px';
                    bracket.style.width = (endRect.right - startRect.left + 8) + 'px';
                }
            });

            // Update nav buttons
            document.getElementById('ctxPrev').disabled = this.scrollPos <= 0;
            document.getElementById('ctxNext').disabled = this.scrollPos >= this.tokens.length - this.contextSize;

            this.updateStats(windowStart, windowEnd);
            this.updateExplanation(windowStart, windowEnd);
        }

        updateStats(start, end) {
            const el = document.getElementById('ctxStats');
            if (!el) return;

            const visible = end - start;
            const forgotten = start;
            const unseen = this.tokens.length - end;

            el.innerHTML = `
                <div class="ctx-stat">
                    <div class="ctx-stat-value">${visible}</div>
                    <div class="ctx-stat-label">Visible Tokens</div>
                </div>
                <div class="ctx-stat">
                    <div class="ctx-stat-value" style="color: var(--color-text-tertiary)">${forgotten}</div>
                    <div class="ctx-stat-label">Forgotten</div>
                </div>
                <div class="ctx-stat">
                    <div class="ctx-stat-value" style="color: var(--color-text-tertiary); opacity: 0.5">${unseen}</div>
                    <div class="ctx-stat-label">Not Yet Seen</div>
                </div>
                <div class="ctx-stat">
                    <div class="ctx-stat-value">${this.tokens.length}</div>
                    <div class="ctx-stat-label">Total Tokens</div>
                </div>
            `;
        }

        updateExplanation(start, end) {
            const el = document.getElementById('ctxExplanation');
            if (!el) return;

            const forgotten = start;
            const visibleText = this.tokens.slice(start, end).join(' ');

            let explanation = `The model currently sees: <strong>"${visibleText}"</strong>`;

            if (forgotten > 0) {
                explanation += `<br><br>The first <strong>${forgotten} tokens</strong> have been "forgotten" — they're outside the context window. The model can no longer reference them when generating its next prediction.`;
            }

            if (this.contextSize <= 4) {
                explanation += `<br><br>⚠️ With such a small window, the model loses important context quickly. This is why early LLMs with small context windows struggled with long conversations.`;
            } else if (this.contextSize >= 10) {
                explanation += `<br><br>✨ Modern models like GPT-4 Turbo and Claude support 100K+ token windows, enabling entire books or codebases to be processed at once.`;
            }

            el.innerHTML = explanation;
        }

        destroy() {}
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { window.contextViz = new ContextWindowViz(); });
    } else {
        window.contextViz = new ContextWindowViz();
    }
})();
