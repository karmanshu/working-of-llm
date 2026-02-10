/**
 * POSITIONAL-ENCODING.JS - Positional Encoding Visualization
 * Shows how sinusoidal position information is added to embeddings
 */

(function() {
    'use strict';

    class PositionalEncodingViz {
        constructor() {
            this.container = null;
            this.canvas = null;
            this.ctx = null;
            this.dpr = window.devicePixelRatio || 1;
            this.selectedPos = 0;
            this.numPositions = 8;
            this.dimensions = 16;

            this.init();
        }

        init() {
            this.container = document.getElementById('positionalViz');
            if (!this.container) {
                console.warn('⚠️ PositionalEncodingViz: Container not found');
                return;
            }
            this.injectStyles();
            this.buildUI();
            this.setupCanvas();
            this.bindEvents();
            this.draw();
            console.log('✅ Positional Encoding Visualization initialized');
        }

        injectStyles() {
            if (document.getElementById('positional-styles')) return;
            const s = document.createElement('style');
            s.id = 'positional-styles';
            s.textContent = `
                .pos-wrapper { display: flex; flex-direction: column; align-items: center; gap: 16px; }
                .pos-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
                .pos-controls label { font-size: 13px; font-weight: 600; color: var(--color-text-secondary); }
                .pos-controls input[type="range"] { width: 140px; accent-color: var(--color-accent-primary); }
                .pos-value { font-weight: 700; color: var(--color-accent-primary); min-width: 80px; font-size: 14px; }
                .pos-canvas { border-radius: 10px; background: rgba(10,10,20,0.4); }
                .pos-token-row {
                    display: flex; gap: 4px; flex-wrap: wrap; justify-content: center;
                }
                .pos-token {
                    padding: 6px 14px; border-radius: 8px; font-size: 13px; font-weight: 600;
                    cursor: pointer; border: 1px solid rgba(255,255,255,0.1);
                    background: var(--color-surface); color: var(--color-text-secondary);
                    transition: all 0.2s ease;
                }
                .pos-token:hover { border-color: var(--color-accent-primary); color: var(--color-text-primary); }
                .pos-token.selected { background: var(--color-accent-primary); color: white; border-color: var(--color-accent-primary); }
                .pos-explanation {
                    padding: 12px 16px; background: var(--color-surface); border-radius: 10px;
                    border-left: 3px solid var(--color-accent-primary); font-size: 13px;
                    line-height: 1.7; color: var(--color-text-secondary); max-width: 550px; text-align: left;
                }
                .pos-explanation strong { color: var(--color-text-primary); }
                .pos-formula {
                    font-family: 'Courier New', monospace; font-size: 12px; padding: 8px 12px;
                    background: rgba(0,0,0,0.2); border-radius: 6px; margin-top: 8px;
                    color: var(--color-accent-secondary, #EC4899);
                }
                .pos-info {
                    padding: 12px 16px; background: rgba(59,130,246,0.08); border: 1px solid rgba(59,130,246,0.2);
                    border-radius: 10px; font-size: 12px; line-height: 1.6; color: var(--color-text-secondary); max-width: 550px; text-align: center;
                }
                .pos-info strong { color: var(--color-info, #3B82F6); }
            `;
            document.head.appendChild(s);
        }

        buildUI() {
            const tokens = ['The', 'cat', 'sat', 'on', 'the', 'mat', 'today', '.'];

            this.container.innerHTML = `
                <div class="pos-wrapper">
                    <p style="color: var(--color-text-secondary); font-size: 13px;">Click a token position to highlight its encoding pattern:</p>
                    <div class="pos-token-row" id="posTokenRow">
                        ${tokens.map((t, i) => `<button class="pos-token${i === 0 ? ' selected' : ''}" data-pos="${i}"><span style="font-size:10px;opacity:0.5">${i}</span> ${t}</button>`).join('')}
                    </div>
                    <canvas class="pos-canvas" id="posCanvas"></canvas>
                    <div class="pos-explanation" id="posExplanation"></div>
                    <div class="pos-info">
                        <strong>💡 Why does position matter?</strong> "The cat sat on the mat" means something 
                        very different from "mat the on sat cat The." Without positional encoding, the model 
                        would treat both identically because attention doesn't know word <strong>order</strong>.
                    </div>
                </div>
            `;

            this.canvas = document.getElementById('posCanvas');
            this.ctx = this.canvas.getContext('2d');
            this.updateExplanation();
        }

        setupCanvas() {
            const width = Math.min(this.container.clientWidth - 40, 600);
            const height = 280;

            this.canvas.width = width * this.dpr;
            this.canvas.height = height * this.dpr;
            this.canvas.style.width = width + 'px';
            this.canvas.style.height = height + 'px';
            this.ctx.scale(this.dpr, this.dpr);
            this.width = width;
            this.height = height;
        }

        bindEvents() {
            document.getElementById('posTokenRow')?.addEventListener('click', (e) => {
                const btn = e.target.closest('.pos-token');
                if (!btn) return;
                this.selectedPos = parseInt(btn.dataset.pos);
                document.querySelectorAll('.pos-token').forEach((b, i) => {
                    b.classList.toggle('selected', i === this.selectedPos);
                });
                this.draw();
                this.updateExplanation();
            });

            let resizeTimer;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => { this.setupCanvas(); this.draw(); }, 200);
            }, { passive: true });
        }

        /**
         * Compute PE value: PE(pos, 2i) = sin(pos / 10000^(2i/d))
         *                   PE(pos, 2i+1) = cos(pos / 10000^(2i/d))
         */
        computePE(pos, dim) {
            const d = this.dimensions;
            const values = [];
            for (let i = 0; i < d; i++) {
                const angle = pos / Math.pow(10000, (2 * Math.floor(i / 2)) / d);
                values.push(i % 2 === 0 ? Math.sin(angle) : Math.cos(angle));
            }
            return values;
        }

        draw() {
            const ctx = this.ctx;
            const w = this.width;
            const h = this.height;
            ctx.clearRect(0, 0, w, h);

            const padding = { top: 30, bottom: 20, left: 50, right: 20 };
            const plotW = w - padding.left - padding.right;
            const plotH = h - padding.top - padding.bottom;

            // Draw y-axis
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padding.left, padding.top);
            ctx.lineTo(padding.left, h - padding.bottom);
            ctx.lineTo(w - padding.right, h - padding.bottom);
            ctx.stroke();

            // Y-axis labels
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText('+1', padding.left - 8, padding.top + 6);
            ctx.fillText('0', padding.left - 8, padding.top + plotH / 2 + 4);
            ctx.fillText('-1', padding.left - 8, h - padding.bottom + 4);

            // Zero line
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.moveTo(padding.left, padding.top + plotH / 2);
            ctx.lineTo(w - padding.right, padding.top + plotH / 2);
            ctx.stroke();
            ctx.setLineDash([]);

            // X-axis label
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.textAlign = 'center';
            ctx.fillText('Dimension →', w / 2, h - 4);

            // Title
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '11px Inter, sans-serif';
            ctx.fillText(`Positional Encoding Waves — All Positions`, w / 2, 16);

            // Draw all position lines (faded)
            for (let pos = 0; pos < this.numPositions; pos++) {
                const values = this.computePE(pos, this.dimensions);
                const isSelected = pos === this.selectedPos;
                
                ctx.beginPath();
                values.forEach((v, d) => {
                    const x = padding.left + (d / (this.dimensions - 1)) * plotW;
                    const y = padding.top + ((1 - v) / 2) * plotH;
                    d === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
                });
                
                if (isSelected) {
                    ctx.strokeStyle = '#4F46E5';
                    ctx.lineWidth = 3;
                    ctx.shadowColor = '#4F46E5';
                    ctx.shadowBlur = 10;
                } else {
                    ctx.strokeStyle = `rgba(255,255,255,0.12)`;
                    ctx.lineWidth = 1;
                }
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;

                // Draw dots on selected line
                if (isSelected) {
                    values.forEach((v, d) => {
                        const x = padding.left + (d / (this.dimensions - 1)) * plotW;
                        const y = padding.top + ((1 - v) / 2) * plotH;
                        ctx.beginPath();
                        ctx.arc(x, y, 4, 0, Math.PI * 2);
                        ctx.fillStyle = '#4F46E5';
                        ctx.fill();
                        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
                        ctx.lineWidth = 1;
                        ctx.stroke();

                        // Value label
                        ctx.fillStyle = 'rgba(255,255,255,0.7)';
                        ctx.font = '9px Courier New, monospace';
                        ctx.textAlign = 'center';
                        ctx.fillText(v.toFixed(2), x, y - 10);
                    });
                }
            }

            // Dimension indices at bottom
            for (let d = 0; d < this.dimensions; d++) {
                const x = padding.left + (d / (this.dimensions - 1)) * plotW;
                ctx.fillStyle = 'rgba(255,255,255,0.3)';
                ctx.font = '9px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(d, x, h - padding.bottom + 14);
            }
        }

        updateExplanation() {
            const el = document.getElementById('posExplanation');
            if (!el) return;

            const pe = this.computePE(this.selectedPos, 4);
            el.innerHTML = `
                <strong>Position ${this.selectedPos}</strong> — Each position gets a unique pattern of sine and cosine waves 
                at different frequencies. Low dimensions change slowly (capturing global position), 
                high dimensions change rapidly (for fine-grained distinctions).
                <div class="pos-formula">
                    PE(${this.selectedPos}) = [${pe.map(v => v.toFixed(3)).join(', ')}, ...]
                </div>
            `;
        }

        destroy() {}
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { window.positionalViz = new PositionalEncodingViz(); });
    } else {
        window.positionalViz = new PositionalEncodingViz();
    }
})();
