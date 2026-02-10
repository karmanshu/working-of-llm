/**
 * NEURAL.JS - Neural Network Visualization
 * Canvas-based interactive neural network with data flow animation
 * Production-refined: proper layout, layer labels, tooltips, particle animation
 */

(function() {
    'use strict';

    class NeuralViz {
        constructor() {
            this.canvas = null;
            this.ctx = null;
            this.container = null;
            this.animating = false;
            this.animationId = null;
            this.particles = [];
            this.hoveredNode = null;
            this.tooltipEl = null;
            this.dpr = window.devicePixelRatio || 1;

            // Network architecture
            this.layers = [
                { name: 'Input', nodes: 4, color: '#4F46E5' },
                { name: 'Hidden 1', nodes: 6, color: '#7C3AED' },
                { name: 'Hidden 2', nodes: 6, color: '#A855F7' },
                { name: 'Output', nodes: 3, color: '#EC4899' }
            ];

            this.nodeRadius = 18;
            this.nodePositions = [];
            this.connections = [];

            // Activation values (for tooltips)
            this.activations = [];

            this.init();
        }

        init() {
            this.cacheDOM();
            if (!this.canvas) {
                console.warn('⚠️ NeuralViz: Canvas element not found');
                return;
            }
            this.setupCanvas();
            this.calculateLayout();
            this.generateActivations();
            this.injectStyles();
            this.injectControls();
            this.createTooltip();
            this.bindEvents();
            this.draw();
            console.log('✅ Neural Network Visualization initialized');
        }

        cacheDOM() {
            this.canvas = document.getElementById('neuralCanvas');
            this.container = this.canvas?.parentElement;
        }

        setupCanvas() {
            const rect = this.container.getBoundingClientRect();
            const width = Math.min(rect.width - 40, 800);
            const height = Math.min(450, Math.max(350, width * 0.55));

            this.canvas.width = width * this.dpr;
            this.canvas.height = height * this.dpr;
            this.canvas.style.width = width + 'px';
            this.canvas.style.height = height + 'px';

            this.ctx = this.canvas.getContext('2d');
            this.ctx.scale(this.dpr, this.dpr);

            this.width = width;
            this.height = height;
        }

        calculateLayout() {
            this.nodePositions = [];
            this.connections = [];

            const layerCount = this.layers.length;
            const layerSpacing = this.width / (layerCount + 1);

            this.layers.forEach((layer, li) => {
                const x = layerSpacing * (li + 1);
                const nodes = [];
                const nodeSpacing = (this.height - 100) / (layer.nodes + 1);

                for (let ni = 0; ni < layer.nodes; ni++) {
                    const y = 50 + nodeSpacing * (ni + 1);
                    nodes.push({ x, y, layerIdx: li, nodeIdx: ni, color: layer.color });
                }
                this.nodePositions.push(nodes);
            });

            // Generate connections between adjacent layers
            for (let li = 0; li < this.nodePositions.length - 1; li++) {
                const fromLayer = this.nodePositions[li];
                const toLayer = this.nodePositions[li + 1];
                fromLayer.forEach((from, fi) => {
                    toLayer.forEach((to, ti) => {
                        const weight = 0.2 + Math.random() * 0.8;
                        this.connections.push({
                            from, to, weight,
                            fromIdx: fi, toIdx: ti,
                            layerIdx: li
                        });
                    });
                });
            }
        }

        generateActivations() {
            this.activations = this.layers.map(layer => {
                return Array.from({ length: layer.nodes }, () => +(Math.random()).toFixed(3));
            });
        }

        injectStyles() {
            if (document.getElementById('neural-refined-styles')) return;
            const style = document.createElement('style');
            style.id = 'neural-refined-styles';
            style.textContent = `
                .neural-controls {
                    display: flex;
                    gap: 10px;
                    margin-bottom: 14px;
                    flex-wrap: wrap;
                }
                .neural-btn {
                    padding: 8px 20px;
                    border-radius: 8px;
                    border: 1px solid var(--color-accent-primary);
                    background: transparent;
                    color: var(--color-accent-primary);
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }
                .neural-btn:hover { background: var(--color-accent-primary); color: white; }
                .neural-btn.active { background: var(--color-accent-primary); color: white; }
                .neural-btn:active { transform: scale(0.96); }
                .neural-tooltip {
                    position: fixed;
                    padding: 8px 14px;
                    background: rgba(15, 15, 30, 0.95);
                    backdrop-filter: blur(8px);
                    border: 1px solid rgba(255,255,255,0.15);
                    border-radius: 8px;
                    font-size: 12px;
                    line-height: 1.5;
                    color: #e8e8f0;
                    pointer-events: none;
                    opacity: 0;
                    transform: translateY(4px);
                    transition: opacity 0.15s ease, transform 0.15s ease;
                    z-index: 1000;
                    max-width: 200px;
                }
                .neural-tooltip.visible {
                    opacity: 1;
                    transform: translateY(0);
                }
                .neural-tooltip strong { color: var(--color-accent-primary); }
                .neural-layer-labels {
                    display: flex;
                    justify-content: space-around;
                    padding: 8px 0 0;
                }
                .neural-layer-label {
                    font-size: 12px;
                    font-weight: 600;
                    color: var(--color-text-tertiary);
                    text-align: center;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
            `;
            document.head.appendChild(style);
        }

        injectControls() {
            if (!this.container) return;

            // Controls
            const controls = document.createElement('div');
            controls.className = 'neural-controls';
            controls.innerHTML = `
                <button class="neural-btn" id="neuralAnimateBtn">▶ Animate Data Flow</button>
                <button class="neural-btn" id="neuralResetBtn">↻ Reset</button>
            `;
            this.canvas.insertAdjacentElement('beforebegin', controls);

            // Layer labels
            const labels = document.createElement('div');
            labels.className = 'neural-layer-labels';
            labels.innerHTML = this.layers.map(l => 
                `<span class="neural-layer-label">${l.name}</span>`
            ).join('');
            this.canvas.insertAdjacentElement('afterend', labels);

            // Bind button events
            document.getElementById('neuralAnimateBtn').addEventListener('click', () => {
                this.toggleAnimation();
            });
            document.getElementById('neuralResetBtn').addEventListener('click', () => {
                this.reset();
            });
        }

        createTooltip() {
            this.tooltipEl = document.createElement('div');
            this.tooltipEl.className = 'neural-tooltip';
            document.body.appendChild(this.tooltipEl);
        }

        bindEvents() {
            // Mouse move for tooltips
            this.canvas.addEventListener('mousemove', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                this.checkHover(x, y, e.clientX, e.clientY);
            });

            this.canvas.addEventListener('mouseleave', () => {
                this.hoveredNode = null;
                this.tooltipEl.classList.remove('visible');
                this.canvas.style.cursor = 'default';
            });

            // Resize handler
            let resizeTimer;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => {
                    this.setupCanvas();
                    this.calculateLayout();
                    this.draw();
                }, 200);
            }, { passive: true });
        }

        checkHover(x, y, clientX, clientY) {
            let found = null;

            for (const layerNodes of this.nodePositions) {
                for (const node of layerNodes) {
                    const dx = x - node.x;
                    const dy = y - node.y;
                    if (dx * dx + dy * dy <= this.nodeRadius * this.nodeRadius) {
                        found = node;
                        break;
                    }
                }
                if (found) break;
            }

            if (found) {
                this.hoveredNode = found;
                this.canvas.style.cursor = 'pointer';

                const layerName = this.layers[found.layerIdx].name;
                const activation = this.activations[found.layerIdx][found.nodeIdx];

                this.tooltipEl.innerHTML = `
                    <strong>${layerName}</strong> — Node ${found.nodeIdx + 1}<br>
                    Activation: <strong>${activation}</strong>
                `;
                this.tooltipEl.style.left = (clientX + 12) + 'px';
                this.tooltipEl.style.top = (clientY - 10) + 'px';
                this.tooltipEl.classList.add('visible');
            } else {
                this.hoveredNode = null;
                this.tooltipEl.classList.remove('visible');
                this.canvas.style.cursor = 'default';
            }

            if (!this.animating) this.draw();
        }

        /**
         * Draw the entire network
         */
        draw() {
            const ctx = this.ctx;
            ctx.clearRect(0, 0, this.width, this.height);

            // Draw connections
            this.drawConnections(ctx);

            // Draw particles
            this.drawParticles(ctx);

            // Draw nodes
            this.drawNodes(ctx);
        }

        drawConnections(ctx) {
            this.connections.forEach(conn => {
                ctx.beginPath();
                ctx.moveTo(conn.from.x, conn.from.y);
                ctx.lineTo(conn.to.x, conn.to.y);
                ctx.strokeStyle = `rgba(255,255,255, ${0.03 + conn.weight * 0.08})`;
                ctx.lineWidth = 0.5 + conn.weight * 1.5;
                ctx.stroke();
            });
        }

        drawNodes(ctx) {
            this.nodePositions.forEach((layerNodes, li) => {
                layerNodes.forEach((node, ni) => {
                    const isHovered = this.hoveredNode === node;
                    const r = isHovered ? this.nodeRadius + 4 : this.nodeRadius;

                    // Glow
                    if (isHovered) {
                        ctx.shadowColor = node.color;
                        ctx.shadowBlur = 20;
                    }

                    // Node circle
                    const gradient = ctx.createRadialGradient(
                        node.x - 3, node.y - 3, r * 0.1,
                        node.x, node.y, r
                    );
                    gradient.addColorStop(0, this.lightenColor(node.color, 30));
                    gradient.addColorStop(1, node.color);

                    ctx.beginPath();
                    ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
                    ctx.fillStyle = gradient;
                    ctx.fill();

                    // Border
                    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                    ctx.lineWidth = 1;
                    ctx.stroke();

                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;

                    // Activation value text
                    const act = this.activations[li][ni];
                    ctx.fillStyle = 'rgba(255,255,255,0.9)';
                    ctx.font = '10px Inter, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(act.toFixed(2), node.x, node.y);
                });
            });
        }

        drawParticles(ctx) {
            this.particles.forEach(p => {
                const t = p.progress;
                const x = p.from.x + (p.to.x - p.from.x) * t;
                const y = p.from.y + (p.to.y - p.from.y) * t;

                // Particle glow
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 10;

                ctx.beginPath();
                ctx.arc(x, y, 4, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.fill();

                // Trail
                ctx.beginPath();
                ctx.moveTo(p.from.x + (p.to.x - p.from.x) * Math.max(0, t - 0.15),
                           p.from.y + (p.to.y - p.from.y) * Math.max(0, t - 0.15));
                ctx.lineTo(x, y);
                ctx.strokeStyle = p.color + '60';
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
            });
        }

        /**
         * Animation loop — particles flow through layers
         */
        toggleAnimation() {
            const btn = document.getElementById('neuralAnimateBtn');

            if (this.animating) {
                this.animating = false;
                cancelAnimationFrame(this.animationId);
                this.particles = [];
                btn.textContent = '▶ Animate Data Flow';
                btn.classList.remove('active');
                this.draw();
                return;
            }

            this.animating = true;
            btn.textContent = '⏸ Pause';
            btn.classList.add('active');
            this.generateActivations();
            this.spawnParticles();
            this.animate();
        }

        spawnParticles() {
            this.particles = [];
            // Create particles for each connection, staggered by layer
            for (let li = 0; li < this.nodePositions.length - 1; li++) {
                const fromLayer = this.nodePositions[li];
                const toLayer = this.nodePositions[li + 1];

                fromLayer.forEach((from, fi) => {
                    // Pick a random target node for this source
                    const ti = fi % toLayer.length;
                    const to = toLayer[ti];
                    this.particles.push({
                        from, to,
                        progress: 0,
                        speed: 0.008 + Math.random() * 0.006,
                        layerIdx: li,
                        delay: li * 0.4 + fi * 0.08,
                        color: this.layers[li].color,
                        active: false
                    });
                });
            }
        }

        animate() {
            if (!this.animating) return;

            let anyActive = false;

            this.particles.forEach(p => {
                if (p.delay > 0) {
                    p.delay -= 0.016;
                    if (p.delay <= 0) p.active = true;
                    anyActive = true;
                    return;
                }

                p.active = true;
                p.progress += p.speed;

                if (p.progress >= 1) {
                    p.progress = 0; // Loop
                    p.delay = p.layerIdx * 0.3;
                    p.active = false;
                }

                anyActive = true;
            });

            this.draw();

            if (anyActive && this.animating) {
                this.animationId = requestAnimationFrame(() => this.animate());
            }
        }

        reset() {
            this.animating = false;
            cancelAnimationFrame(this.animationId);
            this.particles = [];
            this.generateActivations();
            
            const btn = document.getElementById('neuralAnimateBtn');
            if (btn) {
                btn.textContent = '▶ Animate Data Flow';
                btn.classList.remove('active');
            }
            
            this.draw();
        }

        lightenColor(hex, percent) {
            const num = parseInt(hex.replace('#', ''), 16);
            const r = Math.min(255, (num >> 16) + percent);
            const g = Math.min(255, ((num >> 8) & 0x00FF) + percent);
            const b = Math.min(255, (num & 0x0000FF) + percent);
            return `rgb(${r}, ${g}, ${b})`;
        }

        destroy() {
            this.animating = false;
            cancelAnimationFrame(this.animationId);
            if (this.tooltipEl) {
                this.tooltipEl.remove();
            }
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.neuralViz = new NeuralViz();
        });
    } else {
        window.neuralViz = new NeuralViz();
    }
})();
