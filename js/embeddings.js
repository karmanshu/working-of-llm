/**
 * EMBEDDINGS.JS - Vector Embeddings Visualization
 * Interactive 2D scatter plot showing word vectors with semantic clustering
 */

(function() {
    'use strict';

    class EmbeddingsViz {
        constructor() {
            this.container = null;
            this.canvas = null;
            this.ctx = null;
            this.tooltip = null;
            this.dpr = window.devicePixelRatio || 1;
            this.selectedWord = null;
            this.hoveredWord = null;
            this.showDistances = false;

            // Predefined 2D positions for words (simulated T-SNE/PCA output)
            this.words = [
                // Animals cluster
                { text: 'cat', x: 0.25, y: 0.30, cluster: 'animal', color: '#4F46E5' },
                { text: 'dog', x: 0.30, y: 0.35, cluster: 'animal', color: '#4F46E5' },
                { text: 'fish', x: 0.20, y: 0.38, cluster: 'animal', color: '#4F46E5' },
                { text: 'bird', x: 0.28, y: 0.25, cluster: 'animal', color: '#4F46E5' },
                // Actions cluster
                { text: 'run', x: 0.70, y: 0.28, cluster: 'action', color: '#EC4899' },
                { text: 'walk', x: 0.72, y: 0.35, cluster: 'action', color: '#EC4899' },
                { text: 'jump', x: 0.68, y: 0.22, cluster: 'action', color: '#EC4899' },
                { text: 'swim', x: 0.65, y: 0.32, cluster: 'action', color: '#EC4899' },
                // Emotion cluster
                { text: 'happy', x: 0.45, y: 0.72, cluster: 'emotion', color: '#10B981' },
                { text: 'sad', x: 0.50, y: 0.78, cluster: 'emotion', color: '#10B981' },
                { text: 'angry', x: 0.42, y: 0.80, cluster: 'emotion', color: '#10B981' },
                { text: 'calm', x: 0.48, y: 0.68, cluster: 'emotion', color: '#10B981' },
                // Size cluster
                { text: 'big', x: 0.80, y: 0.70, cluster: 'size', color: '#F59E0B' },
                { text: 'small', x: 0.85, y: 0.75, cluster: 'size', color: '#F59E0B' },
                { text: 'tiny', x: 0.88, y: 0.72, cluster: 'size', color: '#F59E0B' },
                { text: 'huge', x: 0.78, y: 0.68, cluster: 'size', color: '#F59E0B' },
            ];

            this.clusterLabels = {
                animal: { name: 'Animals', color: '#4F46E5' },
                action: { name: 'Actions', color: '#EC4899' },
                emotion: { name: 'Emotions', color: '#10B981' },
                size: { name: 'Sizes', color: '#F59E0B' },
            };

            this.init();
        }

        init() {
            this.container = document.getElementById('embeddingsViz');
            if (!this.container) {
                console.warn('⚠️ EmbeddingsViz: Container not found');
                return;
            }
            this.injectStyles();
            this.buildUI();
            this.setupCanvas();
            this.createTooltip();
            this.bindEvents();
            this.draw();
            console.log('✅ Embeddings Visualization initialized');
        }

        injectStyles() {
            if (document.getElementById('embeddings-styles')) return;
            const s = document.createElement('style');
            s.id = 'embeddings-styles';
            s.textContent = `
                .emb-wrapper { display: flex; flex-direction: column; align-items: center; gap: 16px; }
                .emb-controls { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; align-items: center; }
                .emb-btn {
                    padding: 6px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15);
                    background: var(--color-surface); color: var(--color-text-secondary);
                    font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s ease;
                }
                .emb-btn:hover { border-color: var(--color-accent-primary); color: var(--color-text-primary); }
                .emb-btn.active { background: var(--color-accent-primary); color: white; border-color: var(--color-accent-primary); }
                .emb-canvas { border-radius: 10px; cursor: crosshair; background: rgba(10,10,20,0.4); }
                .emb-tooltip {
                    position: fixed; padding: 8px 14px; background: rgba(15,15,30,0.95);
                    backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.15);
                    border-radius: 8px; font-size: 12px; color: #e8e8f0; pointer-events: none;
                    opacity: 0; transition: opacity 0.12s ease; z-index: 1000;
                }
                .emb-tooltip.visible { opacity: 1; }
                .emb-tooltip strong { color: var(--color-accent-primary); }
                .emb-legend { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; }
                .emb-legend-item { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--color-text-tertiary); }
                .emb-dot { width: 10px; height: 10px; border-radius: 50%; }
                .emb-info {
                    padding: 12px 16px; background: rgba(59,130,246,0.08); border: 1px solid rgba(59,130,246,0.2);
                    border-radius: 10px; font-size: 12px; line-height: 1.6; color: var(--color-text-secondary); max-width: 550px; text-align: center;
                }
                .emb-info strong { color: var(--color-info, #3B82F6); }
                .emb-distance {
                    font-size: 13px; color: var(--color-text-secondary);
                    text-align: center; min-height: 20px;
                }
                .emb-distance strong { color: var(--color-accent-primary); }
            `;
            document.head.appendChild(s);
        }

        buildUI() {
            this.container.innerHTML = `
                <div class="emb-wrapper">
                    <div class="emb-controls">
                        <button class="emb-btn" id="embDistToggle">Show Distances</button>
                    </div>
                    <canvas class="emb-canvas" id="embCanvas"></canvas>
                    <div class="emb-distance" id="embDistance">Click a word to see distances to other words</div>
                    <div class="emb-legend" id="embLegend"></div>
                    <div class="emb-info">
                        <strong>💡 What are embeddings?</strong> Each word is represented as a vector 
                        (list of numbers) in a high-dimensional space. Words with similar meanings are 
                        positioned <strong>closer together</strong>. This 2D view is a simplified projection 
                        of what the model actually sees in ~768 dimensions.
                    </div>
                </div>
            `;

            // Build legend
            const legend = document.getElementById('embLegend');
            Object.entries(this.clusterLabels).forEach(([key, val]) => {
                legend.innerHTML += `<div class="emb-legend-item"><span class="emb-dot" style="background:${val.color}"></span>${val.name}</div>`;
            });

            this.canvas = document.getElementById('embCanvas');
            this.ctx = this.canvas.getContext('2d');
        }

        setupCanvas() {
            const width = Math.min(this.container.clientWidth - 40, 600);
            const height = Math.min(400, width * 0.7);

            this.canvas.width = width * this.dpr;
            this.canvas.height = height * this.dpr;
            this.canvas.style.width = width + 'px';
            this.canvas.style.height = height + 'px';
            this.ctx.scale(this.dpr, this.dpr);
            this.width = width;
            this.height = height;
        }

        createTooltip() {
            this.tooltip = document.createElement('div');
            this.tooltip.className = 'emb-tooltip';
            document.body.appendChild(this.tooltip);
        }

        bindEvents() {
            this.canvas.addEventListener('mousemove', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                this.handleHover(e.clientX - rect.left, e.clientY - rect.top, e.clientX, e.clientY);
            });

            this.canvas.addEventListener('mouseleave', () => {
                this.hoveredWord = null;
                this.tooltip.classList.remove('visible');
                this.draw();
            });

            this.canvas.addEventListener('click', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const found = this.findWordAt(e.clientX - rect.left, e.clientY - rect.top);
                this.selectedWord = found === this.selectedWord ? null : found;
                this.updateDistanceDisplay();
                this.draw();
            });

            document.getElementById('embDistToggle')?.addEventListener('click', (e) => {
                this.showDistances = !this.showDistances;
                e.target.classList.toggle('active', this.showDistances);
                this.draw();
            });

            let resizeTimer;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => { this.setupCanvas(); this.draw(); }, 200);
            }, { passive: true });
        }

        findWordAt(x, y) {
            const pad = 30;
            for (const w of this.words) {
                const wx = pad + w.x * (this.width - 2 * pad);
                const wy = pad + w.y * (this.height - 2 * pad);
                if (Math.hypot(x - wx, y - wy) < 18) return w;
            }
            return null;
        }

        handleHover(x, y, cx, cy) {
            const found = this.findWordAt(x, y);
            this.hoveredWord = found;

            if (found) {
                this.canvas.style.cursor = 'pointer';
                this.tooltip.innerHTML = `<strong>"${found.text}"</strong><br>Cluster: ${this.clusterLabels[found.cluster].name}<br>Position: (${found.x.toFixed(2)}, ${found.y.toFixed(2)})`;
                this.tooltip.style.left = (cx + 14) + 'px';
                this.tooltip.style.top = (cy - 10) + 'px';
                this.tooltip.classList.add('visible');
            } else {
                this.canvas.style.cursor = 'crosshair';
                this.tooltip.classList.remove('visible');
            }
            this.draw();
        }

        updateDistanceDisplay() {
            const el = document.getElementById('embDistance');
            if (!el) return;
            if (!this.selectedWord) {
                el.innerHTML = 'Click a word to see distances to other words';
                return;
            }
            const sel = this.selectedWord;
            const distances = this.words
                .filter(w => w !== sel)
                .map(w => ({ text: w.text, dist: Math.hypot(sel.x - w.x, sel.y - w.y) }))
                .sort((a, b) => a.dist - b.dist);
            
            const closest = distances[0];
            const farthest = distances[distances.length - 1];
            el.innerHTML = `<strong>"${sel.text}"</strong> is closest to <strong>"${closest.text}"</strong> (${closest.dist.toFixed(3)}) and farthest from <strong>"${farthest.text}"</strong> (${farthest.dist.toFixed(3)})`;
        }

        draw() {
            const ctx = this.ctx;
            const pad = 30;
            ctx.clearRect(0, 0, this.width, this.height);

            // Draw cluster ellipses
            this.drawClusterRegions(ctx, pad);

            // Draw distance lines if enabled and a word is selected
            if ((this.showDistances || this.selectedWord) && this.selectedWord) {
                this.drawDistanceLines(ctx, pad);
            }

            // Draw word dots
            this.words.forEach(w => {
                const x = pad + w.x * (this.width - 2 * pad);
                const y = pad + w.y * (this.height - 2 * pad);
                const isSelected = w === this.selectedWord;
                const isHovered = w === this.hoveredWord;
                const r = isSelected ? 12 : isHovered ? 10 : 7;

                if (isSelected || isHovered) {
                    ctx.shadowColor = w.color;
                    ctx.shadowBlur = 15;
                }

                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fillStyle = w.color;
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.3)';
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;

                // Label
                ctx.fillStyle = isSelected || isHovered ? '#ffffff' : 'rgba(255,255,255,0.8)';
                ctx.font = (isSelected || isHovered) ? 'bold 13px Inter, sans-serif' : '11px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(w.text, x, y - r - 6);
            });
        }

        drawClusterRegions(ctx, pad) {
            const clusters = {};
            this.words.forEach(w => {
                if (!clusters[w.cluster]) clusters[w.cluster] = [];
                clusters[w.cluster].push(w);
            });

            Object.entries(clusters).forEach(([key, words]) => {
                const xs = words.map(w => pad + w.x * (this.width - 2 * pad));
                const ys = words.map(w => pad + w.y * (this.height - 2 * pad));
                const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
                const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
                const rx = Math.max(...xs.map(x => Math.abs(x - cx))) + 30;
                const ry = Math.max(...ys.map(y => Math.abs(y - cy))) + 30;

                ctx.beginPath();
                ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
                ctx.fillStyle = this.clusterLabels[key].color + '08';
                ctx.fill();
                ctx.strokeStyle = this.clusterLabels[key].color + '20';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
            });
        }

        drawDistanceLines(ctx, pad) {
            const sel = this.selectedWord;
            const sx = pad + sel.x * (this.width - 2 * pad);
            const sy = pad + sel.y * (this.height - 2 * pad);

            this.words.forEach(w => {
                if (w === sel) return;
                const wx = pad + w.x * (this.width - 2 * pad);
                const wy = pad + w.y * (this.height - 2 * pad);
                const dist = Math.hypot(sel.x - w.x, sel.y - w.y);
                const alpha = Math.max(0.08, 0.5 - dist);

                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(wx, wy);
                ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.stroke();
                ctx.setLineDash([]);
            });
        }

        destroy() {
            if (this.tooltip) this.tooltip.remove();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { window.embeddingsViz = new EmbeddingsViz(); });
    } else {
        window.embeddingsViz = new EmbeddingsViz();
    }
})();
