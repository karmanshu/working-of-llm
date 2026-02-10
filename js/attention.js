/**
 * ATTENTION.JS - Attention Mechanism Visualizer
 * Interactive heatmap showing how tokens attend to each other
 * Production-refined: clean grid, color gradient, multi-head, explanations
 */

(function() {
    'use strict';

    class AttentionVisualizer {
        constructor() {
            this.container = null;
            this.canvas = null;
            this.ctx = null;
            this.tooltip = null;
            this.explanationEl = null;
            this.headSlider = null;
            this.headValueEl = null;
            this.dpr = window.devicePixelRatio || 1;

            this.tokens = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
            this.numHeads = 4;
            this.currentHead = 0;
            this.selectedToken = null;
            this.hoveredCell = null;

            // Pre-computed attention weights per head (deterministic)
            this.attentionWeights = this.generateAllHeadWeights();

            this.init();
        }

        init() {
            this.cacheDOM();
            if (!this.container) {
                console.warn('⚠️ AttentionVisualizer: Container element not found');
                return;
            }
            this.injectStyles();
            this.buildUI();
            this.createTooltip();
            this.bindEvents();
            this.drawHeatmap();
            console.log('✅ Attention Visualizer initialized');
        }

        cacheDOM() {
            this.container = document.getElementById('attentionViz') || 
                             document.querySelector('.attention-viz');
        }

        /**
         * Generate deterministic attention weights for all heads
         */
        generateAllHeadWeights() {
            const allWeights = [];

            // Head 0: Strong local attention (each token attends to neighbors)
            allWeights.push(this.generateLocalAttention());

            // Head 1: Semantic attention (content words attend to each other)
            allWeights.push(this.generateSemanticAttention());

            // Head 2: Positional attention (early tokens get more attention)
            allWeights.push(this.generatePositionalAttention());

            // Head 3: Uniform attention (roughly equal distribution)
            allWeights.push(this.generateUniformAttention());

            return allWeights;
        }

        generateLocalAttention() {
            const n = this.tokens.length;
            const weights = [];
            for (let i = 0; i < n; i++) {
                const row = [];
                for (let j = 0; j < n; j++) {
                    const dist = Math.abs(i - j);
                    const w = Math.max(0.02, Math.exp(-dist * 0.8));
                    row.push(w);
                }
                weights.push(this.softmax(row));
            }
            return weights;
        }

        generateSemanticAttention() {
            const n = this.tokens.length;
            const contentWordIdx = [1, 2, 5]; // cat, sat, mat
            const weights = [];
            for (let i = 0; i < n; i++) {
                const row = [];
                for (let j = 0; j < n; j++) {
                    const isContent = contentWordIdx.includes(i) && contentWordIdx.includes(j);
                    row.push(isContent ? 0.8 + Math.random() * 0.2 : 0.05 + Math.random() * 0.1);
                }
                weights.push(this.softmax(row));
            }
            return weights;
        }

        generatePositionalAttention() {
            const n = this.tokens.length;
            const weights = [];
            for (let i = 0; i < n; i++) {
                const row = [];
                for (let j = 0; j < n; j++) {
                    // Triangular: tokens attend more to earlier positions
                    const w = j <= i ? 0.3 + (1 - j / n) * 0.7 : 0.05;
                    row.push(w);
                }
                weights.push(this.softmax(row));
            }
            return weights;
        }

        generateUniformAttention() {
            const n = this.tokens.length;
            const weights = [];
            for (let i = 0; i < n; i++) {
                const row = Array(n).fill(1 / n);
                weights.push(row);
            }
            return weights;
        }

        softmax(arr) {
            const max = Math.max(...arr);
            const exps = arr.map(x => Math.exp(x - max));
            const sum = exps.reduce((a, b) => a + b, 0);
            return exps.map(e => e / sum);
        }

        injectStyles() {
            if (document.getElementById('attention-refined-styles')) return;
            const style = document.createElement('style');
            style.id = 'attention-refined-styles';
            style.textContent = `
                .attn-wrapper {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                    align-items: center;
                }
                .attn-controls {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    flex-wrap: wrap;
                    justify-content: center;
                }
                .attn-head-control {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                .attn-head-control label {
                    font-size: 13px;
                    font-weight: 600;
                    color: var(--color-text-secondary);
                }
                .attn-head-control input[type="range"] {
                    width: 120px;
                    accent-color: var(--color-accent-primary);
                }
                .attn-head-value {
                    font-weight: 700;
                    color: var(--color-accent-primary);
                    font-size: 14px;
                    min-width: 60px;
                }
                .attn-canvas-wrap {
                    position: relative;
                    display: inline-block;
                }
                .attn-canvas {
                    border-radius: 10px;
                    cursor: crosshair;
                }
                .attn-tooltip {
                    position: fixed;
                    padding: 6px 12px;
                    background: rgba(15, 15, 30, 0.95);
                    backdrop-filter: blur(8px);
                    border: 1px solid rgba(255,255,255,0.15);
                    border-radius: 6px;
                    font-size: 12px;
                    color: #e8e8f0;
                    pointer-events: none;
                    opacity: 0;
                    transition: opacity 0.12s ease;
                    z-index: 1000;
                    white-space: nowrap;
                }
                .attn-tooltip.visible { opacity: 1; }
                .attn-tooltip strong { color: var(--color-accent-primary); }
                .attn-explanation {
                    padding: 14px 18px;
                    background: var(--color-surface);
                    border-radius: 10px;
                    border-left: 3px solid var(--color-accent-primary);
                    font-size: 13px;
                    line-height: 1.7;
                    color: var(--color-text-secondary);
                    max-width: 500px;
                    text-align: left;
                    transition: all 0.3s ease;
                }
                .attn-explanation strong { color: var(--color-text-primary); }
                .attn-color-scale {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 11px;
                    color: var(--color-text-tertiary);
                }
                .attn-scale-bar {
                    width: 120px;
                    height: 12px;
                    border-radius: 4px;
                    background: linear-gradient(to right, #1e1e30, #4F46E5, #EC4899, #F59E0B);
                }
                .attn-token-list {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                    justify-content: center;
                }
                .attn-token-btn {
                    padding: 4px 12px;
                    border-radius: 6px;
                    border: 1px solid rgba(255,255,255,0.1);
                    background: var(--color-surface);
                    color: var(--color-text-secondary);
                    font-size: 13px;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }
                .attn-token-btn:hover { border-color: var(--color-accent-primary); color: var(--color-text-primary); }
                .attn-token-btn.selected { 
                    background: var(--color-accent-primary); 
                    color: white; 
                    border-color: var(--color-accent-primary);
                }
            `;
            document.head.appendChild(style);
        }

        buildUI() {
            this.container.innerHTML = '';

            const wrapper = document.createElement('div');
            wrapper.className = 'attn-wrapper';

            // Controls
            wrapper.innerHTML = `
                <div class="attn-controls">
                    <div class="attn-head-control">
                        <label>Attention Head:</label>
                        <input type="range" id="attnHeadSlider" min="0" max="${this.numHeads - 1}" value="0" step="1">
                        <span class="attn-head-value" id="attnHeadValue">Head 1</span>
                    </div>
                    <div class="attn-color-scale">
                        <span>Low</span>
                        <div class="attn-scale-bar"></div>
                        <span>High</span>
                    </div>
                </div>
                <div class="attn-token-list" id="attnTokenList"></div>
                <div class="attn-canvas-wrap">
                    <canvas class="attn-canvas" id="attnCanvas"></canvas>
                </div>
                <div class="attn-explanation" id="attnExplanation"></div>
            `;

            this.container.appendChild(wrapper);

            // Cache new DOM refs
            this.canvas = document.getElementById('attnCanvas');
            this.ctx = this.canvas.getContext('2d');
            this.headSlider = document.getElementById('attnHeadSlider');
            this.headValueEl = document.getElementById('attnHeadValue');
            this.explanationEl = document.getElementById('attnExplanation');

            // Build token buttons
            const tokenList = document.getElementById('attnTokenList');
            this.tokens.forEach((token, i) => {
                const btn = document.createElement('button');
                btn.className = 'attn-token-btn';
                btn.textContent = token;
                btn.dataset.idx = i;
                btn.addEventListener('click', () => {
                    this.selectToken(i);
                });
                tokenList.appendChild(btn);
            });

            // Set canvas size
            this.setupCanvas();
            this.updateExplanation();
        }

        setupCanvas() {
            const n = this.tokens.length;
            const cellSize = 55;
            const labelSpace = 60;
            const width = cellSize * n + labelSpace;
            const height = cellSize * n + labelSpace;

            this.cellSize = cellSize;
            this.labelSpace = labelSpace;

            this.canvas.width = width * this.dpr;
            this.canvas.height = height * this.dpr;
            this.canvas.style.width = width + 'px';
            this.canvas.style.height = height + 'px';
            this.ctx.scale(this.dpr, this.dpr);

            this.canvasWidth = width;
            this.canvasHeight = height;
        }

        createTooltip() {
            this.tooltip = document.createElement('div');
            this.tooltip.className = 'attn-tooltip';
            document.body.appendChild(this.tooltip);
        }

        bindEvents() {
            // Head slider
            this.headSlider.addEventListener('input', () => {
                this.currentHead = parseInt(this.headSlider.value);
                this.headValueEl.textContent = `Head ${this.currentHead + 1}`;
                this.drawHeatmap();
                this.updateExplanation();
            });

            // Canvas hover
            this.canvas.addEventListener('mousemove', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                this.handleHover(x, y, e.clientX, e.clientY);
            });

            this.canvas.addEventListener('mouseleave', () => {
                this.hoveredCell = null;
                this.tooltip.classList.remove('visible');
            });

            // Canvas click
            this.canvas.addEventListener('click', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const y = e.clientY - rect.top;
                const row = Math.floor((y - this.labelSpace) / this.cellSize);
                if (row >= 0 && row < this.tokens.length) {
                    this.selectToken(row);
                }
            });
        }

        handleHover(x, y, clientX, clientY) {
            const col = Math.floor((x - this.labelSpace) / this.cellSize);
            const row = Math.floor((y - this.labelSpace) / this.cellSize);

            if (row >= 0 && row < this.tokens.length && col >= 0 && col < this.tokens.length) {
                const weight = this.attentionWeights[this.currentHead][row][col];
                this.hoveredCell = { row, col };

                this.tooltip.innerHTML = `
                    <strong>"${this.tokens[row]}"</strong> → <strong>"${this.tokens[col]}"</strong><br>
                    Weight: <strong>${(weight * 100).toFixed(1)}%</strong>
                `;
                this.tooltip.style.left = (clientX + 14) + 'px';
                this.tooltip.style.top = (clientY - 10) + 'px';
                this.tooltip.classList.add('visible');
            } else {
                this.hoveredCell = null;
                this.tooltip.classList.remove('visible');
            }

            this.drawHeatmap();
        }

        selectToken(idx) {
            this.selectedToken = this.selectedToken === idx ? null : idx;

            // Update button styles
            document.querySelectorAll('.attn-token-btn').forEach((btn, i) => {
                btn.classList.toggle('selected', i === this.selectedToken);
            });

            this.drawHeatmap();
            this.updateExplanation();
        }

        /**
         * Draw the attention heatmap
         */
        drawHeatmap() {
            const ctx = this.ctx;
            const n = this.tokens.length;
            const cs = this.cellSize;
            const ls = this.labelSpace;

            ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);

            const weights = this.attentionWeights[this.currentHead];

            // Draw column labels (top)
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.font = '12px Inter, sans-serif';

            for (let j = 0; j < n; j++) {
                const x = ls + j * cs + cs / 2;
                ctx.fillStyle = this.selectedToken === j ? 
                    'var(--color-accent-primary, #4F46E5)' : 
                    'rgba(255,255,255,0.6)';
                ctx.fillText(this.tokens[j], x, ls - 8);
            }

            // Draw row labels (left)
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';

            for (let i = 0; i < n; i++) {
                const y = ls + i * cs + cs / 2;
                ctx.fillStyle = this.selectedToken === i ? 
                    'var(--color-accent-primary, #4F46E5)' : 
                    'rgba(255,255,255,0.6)';
                ctx.fillText(this.tokens[i], ls - 10, y);
            }

            // Draw cells
            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    const x = ls + j * cs;
                    const y = ls + i * cs;
                    const w = weights[i][j];

                    // Determine if this cell should be highlighted
                    const isRowSelected = this.selectedToken === i;
                    const isColSelected = this.selectedToken === j;
                    const isHovered = this.hoveredCell && 
                                      this.hoveredCell.row === i && 
                                      this.hoveredCell.col === j;

                    // Color based on weight intensity
                    const color = this.weightToColor(w, isRowSelected || isColSelected);

                    // Cell background
                    ctx.fillStyle = color;
                    ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);

                    // Rounded corners effect
                    ctx.strokeStyle = isHovered ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.05)';
                    ctx.lineWidth = isHovered ? 2 : 0.5;
                    ctx.strokeRect(x + 1, y + 1, cs - 2, cs - 2);

                    // Weight value text
                    if (w > 0.05) {
                        ctx.fillStyle = w > 0.3 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)';
                        ctx.font = '11px Inter, sans-serif';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText((w * 100).toFixed(0) + '%', x + cs / 2, y + cs / 2);
                    }
                }
            }

            // Draw "Query" and "Key" axis labels
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';

            //  Top axis label
            ctx.fillText('Keys →', ls + (n * cs) / 2, 12);

            // Left axis label (rotated)
            ctx.translate(12, ls + (n * cs) / 2);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText('Queries →', 0, 0);
            ctx.restore();
        }

        /**
         * Map weight to color (cool → warm gradient)
         */
        weightToColor(weight, highlighted) {
            const w = Math.min(1, Math.max(0, weight));
            
            // Cool (deep blue) → Mid (purple) → Warm (orange/yellow)
            let r, g, b, a;
            
            if (w < 0.15) {
                // Very low: near background
                r = 30; g = 30; b = 48;
                a = 0.3 + w * 2;
            } else if (w < 0.3) {
                // Low: indigo
                const t = (w - 0.15) / 0.15;
                r = 30 + t * 49; g = 30 + t * 40; b = 48 + t * 181;
                a = 0.5 + t * 0.3;
            } else if (w < 0.5) {
                // Medium: purple to pink
                const t = (w - 0.3) / 0.2;
                r = 79 + t * 157; g = 70 - t * 12; b = 229 - t * 76;
                a = 0.7 + t * 0.2;
            } else {
                // High: pink to orange
                const t = (w - 0.5) / 0.5;
                r = 236 + t * 9; g = 58 + t * 100; b = 153 - t * 142;
                a = 0.85 + t * 0.15;
            }

            if (highlighted) {
                a = Math.min(1, a + 0.15);
            }

            return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(2)})`;
        }

        /**
         * Update explanation text based on current state
         */
        updateExplanation() {
            if (!this.explanationEl) return;

            const headNames = [
                'Local Attention',
                'Semantic Attention', 
                'Positional (Causal) Attention',
                'Uniform Attention'
            ];

            const headExplanations = [
                'Each token primarily attends to its <strong>immediate neighbors</strong>. This pattern helps capture local grammar and phrase structure.',
                'Content words like <strong>"cat"</strong>, <strong>"sat"</strong>, and <strong>"mat"</strong> attend strongly to each other, ignoring function words. This captures <strong>semantic relationships</strong>.',
                'Tokens attend most to <strong>earlier positions</strong> (causal masking). This is how autoregressive models ensure they only look at previous context.',
                'Attention is spread <strong>roughly equally</strong> across all tokens. This acts as a baseline that captures the full sentence context.'
            ];

            let html = `<strong>Head ${this.currentHead + 1}: ${headNames[this.currentHead]}</strong><br>${headExplanations[this.currentHead]}`;

            if (this.selectedToken !== null) {
                const token = this.tokens[this.selectedToken];
                const row = this.attentionWeights[this.currentHead][this.selectedToken];
                const maxIdx = row.indexOf(Math.max(...row));
                html += `<br><br>Selected: <strong>"${token}"</strong> attends most to <strong>"${this.tokens[maxIdx]}"</strong> (${(row[maxIdx] * 100).toFixed(1)}%)`;
            }

            this.explanationEl.innerHTML = html;
        }

        destroy() {
            if (this.tooltip) this.tooltip.remove();
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.attentionViz = new AttentionVisualizer();
        });
    } else {
        window.attentionViz = new AttentionVisualizer();
    }
})();
