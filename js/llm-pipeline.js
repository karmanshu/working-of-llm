/**
 * LLM PIPELINE SIMULATOR
 * Visualizes the step-by-step matrix transformations in a Transformer.
 */

(function() {
    'use strict';

    class LLMPipeline {
        constructor() {
            this.currentStep = 0;
            this.isAutoRunning = false;
            this.delay = 800;
            
            // Mock Data
            this.tokens = ['The', 'cat', 'sat', 'on', 'mat'];
            this.dimensions = 4; // Embedding dimension size for viz
            this.hiddenDim = 16; // FFN hidden dimension
            this.vocabSize = 50000; // Vocabulary size
            this.numHeads = 4; // Attention heads
            
            // Tensor shape annotations for Phase 3
            this.tensorShapes = {
                input: '[batch=1, seq_len=5]',
                embedding: '[batch=1, seq_len=5, d_model=4]',
                attention: '[batch=1, heads=4, seq_len=5, d_k=4]',
                ffn: '[batch=1, seq_len=5, d_ff=16]',
                output: '[batch=1, seq_len=5, vocab=50000]'
            };
            
            this.init();
        }

        init() {
            this.cacheDOM();
            this.bindEvents();
            this.renderInitialState();
            console.log('🧠 LLM Visual Pipeline Loaded');
        }

        cacheDOM() {
            this.btnStep = document.getElementById('runPipelineBtn');
            this.btnAuto = document.getElementById('autoRunBtn');
            this.stages = [
                document.getElementById('stageInput'),
                document.getElementById('stageEmbedding'),
                document.getElementById('stageAttention'),
                document.getElementById('stageFeedForward'),
                document.getElementById('stageOutput')
            ];
            
            this.vizInput = document.getElementById('vizInput');
            this.vizEmbedding = document.getElementById('vizEmbedding');
            this.vizAttention = document.getElementById('vizAttention');
            this.vizFFN = document.getElementById('vizFFN');
            this.vizOutput = document.getElementById('vizOutput');
        }

        bindEvents() {
            if(this.btnStep) this.btnStep.addEventListener('click', () => this.nextStep());
            if(this.btnAuto) this.btnAuto.addEventListener('click', () => this.toggleAutoRun());
        }

        renderInitialState() {
            // Render Input Tokens with tensor shape annotation
            this.vizInput.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.input}</div>
                <div class="token-row">
                    ${this.tokens.map(t => `<div class="token-chip">${t}</div>`).join('')}
                </div>
            `;
            this.injectTensorStyles();
        }

        injectTensorStyles() {
            if (document.getElementById('pipeline-phase3-styles')) return;
            
            const style = document.createElement('style');
            style.id = 'pipeline-phase3-styles';
            style.textContent = `
                .tensor-shape {
                    font-family: 'Monaco', 'Consolas', monospace;
                    font-size: 10px;
                    color: #10b981;
                    background: rgba(16, 185, 129, 0.1);
                    padding: 4px 8px;
                    border-radius: 4px;
                    margin-bottom: 8px;
                    display: inline-block;
                    border: 1px solid rgba(16, 185, 129, 0.3);
                }
                
                .token-row {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                }
                
                .dim-label {
                    font-size: 9px;
                    color: #888;
                    text-align: center;
                    margin-top: 4px;
                }
                
                .axis-label {
                    font-size: 10px;
                    color: #f59e0b;
                    font-weight: 600;
                }
                
                .softmax-viz {
                    margin-top: 12px;
                    padding: 12px;
                    background: rgba(0,0,0,0.2);
                    border-radius: 8px;
                }
                
                .softmax-title {
                    font-size: 11px;
                    color: #888;
                    margin-bottom: 8px;
                }
                
                .softmax-curve {
                    height: 60px;
                    display: flex;
                    align-items: flex-end;
                    gap: 2px;
                }
                
                .softmax-bar {
                    flex: 1;
                    background: linear-gradient(to top, #3b82f6, #8b5cf6);
                    border-radius: 2px 2px 0 0;
                    transition: height 0.5s ease;
                }
                
                .temp-label {
                    font-size: 10px;
                    color: #ec4899;
                    margin-top: 8px;
                    text-align: center;
                }
                
                .operation-label {
                    font-size: 11px;
                    color: #f59e0b;
                    padding: 4px 8px;
                    background: rgba(245, 158, 11, 0.1);
                    border-radius: 4px;
                    margin: 8px 0;
                    display: inline-block;
                }
                
                .dot-product-viz {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    margin: 8px 0;
                    font-size: 12px;
                }
                
                .dot-product-viz .equals {
                    color: #10b981;
                    font-weight: bold;
                }
            `;
            document.head.appendChild(style);
        }

        nextStep() {
            // Reset if at end
            if (this.currentStep >= this.stages.length) {
                this.currentStep = 0;
                this.resetStages();
            }

            this.activateStage(this.currentStep);
            this.visualizeStage(this.currentStep);
            
            this.currentStep++;
        }

        resetStages() {
            this.stages.forEach(s => s.classList.remove('active'));
            // Clear visualization contents if needed, or keep them persistent
        }

        activateStage(index) {
            this.stages.forEach((s, i) => {
                if (i === index) s.classList.add('active');
                else s.classList.remove('active');
            });
        }

        visualizeStage(index) {
            switch(index) {
                case 0: // Input
                    this.renderInputWithShape();
                    break;
                case 1: // Embedding
                    this.renderEmbeddingWithShape();
                    break;
                case 2: // Attention (Q, K, V)
                    this.renderAttentionEnhanced();
                    break;
                case 3: // FFN
                    this.renderFFNWithShape();
                    break;
                case 4: // Output
                    this.renderOutputProbsEnhanced();
                    break;
            }
        }

        renderInputWithShape() {
            this.vizInput.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.input}</div>
                <div class="axis-label">seq_len = ${this.tokens.length}</div>
                <div class="token-row">
                    ${this.tokens.map((t, i) => `
                        <div class="token-chip" style="animation-delay: ${i * 0.1}s">
                            ${t}
                            <div class="dim-label">pos ${i}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        renderEmbeddingWithShape() {
            this.vizEmbedding.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.embedding}</div>
                <div class="operation-label">Embedding Lookup: token_id → d_model vector</div>
            `;
            const grid = document.createElement('div');
            grid.className = 'matrix-viz';
            this.renderMatrix(grid, 5, 4, () => Math.random().toFixed(2));
            this.vizEmbedding.appendChild(grid);
            
            // Add dimension labels
            const dimRow = document.createElement('div');
            dimRow.className = 'dim-label';
            dimRow.innerHTML = '← d_model = 4 →';
            this.vizEmbedding.appendChild(dimRow);
        }

        renderFFNWithShape() {
            this.vizFFN.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.ffn}</div>
                <div class="operation-label">FFN: ReLU(x·W₁ + b₁)·W₂ + b₂</div>
            `;
            const grid = document.createElement('div');
            grid.className = 'matrix-viz';
            this.renderMatrix(grid, 5, 4, () => Math.random().toFixed(2));
            this.vizFFN.appendChild(grid);
        }

        renderMatrix(container, rows, cols, contentFn, type='number') {
            container.innerHTML = '';
            
            for(let r=0; r<rows; r++) {
                const rowDiv = document.createElement('div');
                rowDiv.className = 'matrix-row';
                
                for(let c=0; c<cols; c++) {
                    const cell = document.createElement('div');
                    cell.className = 'matrix-cell';
                    
                    if (type === 'token') {
                        cell.style.width = '60px';
                        cell.textContent = contentFn(c);
                    } else {
                        // Number
                        const val = parseFloat(contentFn(r, c));
                        cell.textContent = val.toFixed(1);
                        cell.style.backgroundColor = `rgba(79, 70, 229, ${val})`; // Heatmap
                    }
                    
                    // Animate in
                    cell.style.opacity = '0';
                    cell.style.transform = 'translateY(10px)';
                    setTimeout(() => {
                        cell.style.opacity = '1';
                        cell.style.transform = 'translateY(0)';
                    }, (r * cols + c) * 30);
                    
                    rowDiv.appendChild(cell);
                }
                container.appendChild(rowDiv);
            }
        }

        renderAttentionEnhanced() {
            this.vizAttention.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.attention}</div>
            `;
            
            // Create enhanced Q, K, V blocks
            ['Query (Q)', 'Key (K)', 'Value (V)'].forEach((title, idx) => {
                const block = document.createElement('div');
                block.className = 'attn-block';
                
                const header = document.createElement('div');
                header.className = 'attn-title';
                header.textContent = title;
                block.appendChild(header);
                
                const shape = document.createElement('div');
                shape.className = 'tensor-shape';
                shape.textContent = '[5, 4]';
                shape.style.fontSize = '9px';
                block.appendChild(shape);
                
                const grid = document.createElement('div');
                grid.className = 'matrix-viz';
                this.renderMatrix(grid, 5, 3, () => Math.random().toFixed(2));
                block.appendChild(grid);
                
                this.vizAttention.appendChild(block);
            });
            
            // Add dot product explanation
            const dotProduct = document.createElement('div');
            dotProduct.className = 'dot-product-viz';
            dotProduct.innerHTML = `
                <span class="operation-label">Attention = softmax(Q·K^T / √d_k) · V</span>
            `;
            this.vizAttention.appendChild(dotProduct);
            
            // Add softmax visualization
            this.renderSoftmaxViz(this.vizAttention);
        }

        renderSoftmaxViz(container) {
            const softmaxDiv = document.createElement('div');
            softmaxDiv.className = 'softmax-viz';
            softmaxDiv.innerHTML = `
                <div class="softmax-title">Attention Weights (after softmax)</div>
                <div class="softmax-curve" id="softmaxCurve"></div>
                <div class="temp-label">Temperature: 1.0</div>
            `;
            container.appendChild(softmaxDiv);
            
            // Render softmax bars
            const curve = softmaxDiv.querySelector('.softmax-curve');
            const weights = [0.5, 0.25, 0.12, 0.08, 0.05]; // Mock softmax output
            weights.forEach((w, i) => {
                const bar = document.createElement('div');
                bar.className = 'softmax-bar';
                bar.style.height = '0';
                curve.appendChild(bar);
                
                setTimeout(() => {
                    bar.style.height = `${w * 100}%`;
                }, 100 * i);
            });
        }

        renderOutputProbsEnhanced() {
            const vocab = ['mat', 'rug', 'floor', 'bed', 'table'];
            const probs = [0.85, 0.10, 0.03, 0.01, 0.01];
            
            this.vizOutput.innerHTML = `
                <div class="tensor-shape">${this.tensorShapes.output}</div>
                <div class="operation-label">Softmax → Probability Distribution</div>
            `;
            
            // Calculate entropy for display
            const entropy = -probs.reduce((sum, p) => sum + (p > 0 ? p * Math.log2(p) : 0), 0);
            
            vocab.forEach((word, i) => {
                const bar = document.createElement('div');
                bar.className = 'prob-bar';
                
                const fill = document.createElement('div');
                fill.className = 'prob-fill';
                fill.style.width = '0%';
                
                const label = document.createElement('div');
                label.className = 'prob-label';
                label.textContent = `${word} (${(probs[i]*100).toFixed(1)}%)`;
                
                bar.appendChild(fill);
                bar.appendChild(label);
                this.vizOutput.appendChild(bar);
                
                setTimeout(() => {
                    fill.style.width = `${probs[i] * 100}%`;
                }, 100 * i);
            });
            
            // Add entropy indicator
            const entropyDiv = document.createElement('div');
            entropyDiv.className = 'temp-label';
            entropyDiv.innerHTML = `Entropy: ${entropy.toFixed(2)} bits | Temperature: 1.0 → low randomness`;
            this.vizOutput.appendChild(entropyDiv);
        }

        toggleAutoRun() {
            this.isAutoRunning = !this.isAutoRunning;
            if (this.btnAuto) {
                this.btnAuto.textContent = this.isAutoRunning ? 'Stop Auto' : 'Auto-Run';
            }
            
            if (this.isAutoRunning) {
                this.nextStep();
                this.autoInterval = setInterval(() => this.nextStep(), 2500);
            } else {
                clearInterval(this.autoInterval);
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => new LLMPipeline());
    } else {
        new LLMPipeline();
    }
})();
