/**
 * SECURITY.JS - Security Utilities
 * XSS protection, input sanitization, and safe DOM operations
 * Phase 3 Core Architecture
 */

(function() {
    'use strict';

    class SecurityUtils {
        constructor() {
            // HTML entities for escaping
            this.htmlEntities = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#x27;',
                '/': '&#x2F;',
                '`': '&#x60;',
                '=': '&#x3D;'
            };
            
            // Allowed tags for safe HTML
            this.allowedTags = new Set([
                'a', 'abbr', 'b', 'blockquote', 'br', 'code', 'dd', 'div', 'dl', 'dt',
                'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li',
                'ol', 'p', 'pre', 'span', 'strong', 'sub', 'sup', 'table', 'tbody',
                'td', 'th', 'thead', 'tr', 'u', 'ul'
            ]);
            
            // Allowed attributes
            this.allowedAttributes = new Set([
                'alt', 'class', 'height', 'href', 'id', 'src', 'style', 'target',
                'title', 'width', 'aria-label', 'aria-hidden', 'role', 'data-*'
            ]);
            
            // Dangerous patterns
            this.dangerousPatterns = [
                /javascript:/gi,
                /vbscript:/gi,
                /data:/gi,
                /on\w+=/gi,
                /<script/gi,
                /<\/script/gi,
                /<iframe/gi,
                /<object/gi,
                /<embed/gi,
                /<form/gi,
                /expression\(/gi,
                /url\(/gi
            ];
            
            console.log('✅ Security Utils initialized');
        }

        /**
         * Escape HTML entities
         * @param {string} str - String to escape
         * @returns {string} Escaped string
         */
        escapeHTML(str) {
            if (typeof str !== 'string') return '';
            
            return str.replace(/[&<>"'`=\/]/g, char => this.htmlEntities[char]);
        }

        /**
         * Unescape HTML entities
         * @param {string} str - String to unescape
         * @returns {string} Unescaped string
         */
        unescapeHTML(str) {
            if (typeof str !== 'string') return '';
            
            const doc = new DOMParser().parseFromString(str, 'text/html');
            return doc.body.textContent || '';
        }

        /**
         * Sanitize HTML (remove dangerous content)
         * @param {string} html - HTML to sanitize
         * @param {Object} options - Options
         * @returns {string} Sanitized HTML
         */
        sanitizeHTML(html, options = {}) {
            if (typeof html !== 'string') return '';
            
            const allowedTags = options.allowedTags || this.allowedTags;
            const allowedAttributes = options.allowedAttributes || this.allowedAttributes;
            
            // Check for dangerous patterns first
            for (const pattern of this.dangerousPatterns) {
                if (pattern.test(html)) {
                    console.warn('[Security] Dangerous pattern detected:', pattern);
                    html = html.replace(pattern, '');
                }
            }
            
            // Parse HTML
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const sanitized = this.sanitizeNode(doc.body, allowedTags, allowedAttributes);
            
            return sanitized.innerHTML;
        }

        /**
         * Recursively sanitize DOM node
         * @param {Node} node - Node to sanitize
         * @param {Set} allowedTags - Allowed tags
         * @param {Set} allowedAttributes - Allowed attributes
         * @returns {Node} Sanitized node
         */
        sanitizeNode(node, allowedTags, allowedAttributes) {
            const nodesToRemove = [];
            
            node.childNodes.forEach(child => {
                if (child.nodeType === Node.ELEMENT_NODE) {
                    const tagName = child.tagName.toLowerCase();
                    
                    if (!allowedTags.has(tagName)) {
                        nodesToRemove.push(child);
                        return;
                    }
                    
                    // Remove disallowed attributes
                    const attributesToRemove = [];
                    for (const attr of child.attributes) {
                        const attrName = attr.name.toLowerCase();
                        
                        // Check if attribute is allowed
                        let allowed = allowedAttributes.has(attrName);
                        
                        // Check for data-* attributes
                        if (!allowed && attrName.startsWith('data-')) {
                            allowed = allowedAttributes.has('data-*');
                        }
                        
                        if (!allowed) {
                            attributesToRemove.push(attr.name);
                        }
                        
                        // Check for dangerous values
                        if (this.isDangerousAttributeValue(attr.value)) {
                            attributesToRemove.push(attr.name);
                        }
                    }
                    
                    attributesToRemove.forEach(attr => child.removeAttribute(attr));
                    
                    // Recursively sanitize children
                    this.sanitizeNode(child, allowedTags, allowedAttributes);
                }
            });
            
            nodesToRemove.forEach(n => n.remove());
            
            return node;
        }

        /**
         * Check if attribute value is dangerous
         * @param {string} value - Attribute value
         * @returns {boolean} Whether value is dangerous
         */
        isDangerousAttributeValue(value) {
            if (!value) return false;
            
            const lowerValue = value.toLowerCase().trim();
            
            return this.dangerousPatterns.some(pattern => pattern.test(lowerValue));
        }

        /**
         * Safe innerHTML setter
         * @param {Element} element - Target element
         * @param {string} html - HTML to set
         * @param {Object} options - Sanitization options
         */
        safeInnerHTML(element, html, options = {}) {
            if (!(element instanceof Element)) {
                console.error('[Security] Invalid element');
                return;
            }
            
            element.innerHTML = this.sanitizeHTML(html, options);
        }

        /**
         * Safe text content setter
         * @param {Element} element - Target element
         * @param {string} text - Text to set
         */
        safeTextContent(element, text) {
            if (!(element instanceof Element)) {
                console.error('[Security] Invalid element');
                return;
            }
            
            element.textContent = text;
        }

        /**
         * Safe attribute setter
         * @param {Element} element - Target element
         * @param {string} name - Attribute name
         * @param {string} value - Attribute value
         */
        safeSetAttribute(element, name, value) {
            if (!(element instanceof Element)) {
                console.error('[Security] Invalid element');
                return;
            }
            
            // Block dangerous attributes
            const lowerName = name.toLowerCase();
            if (lowerName.startsWith('on') || lowerName === 'srcdoc') {
                console.warn('[Security] Blocked dangerous attribute:', name);
                return;
            }
            
            // Sanitize href/src attributes
            if (lowerName === 'href' || lowerName === 'src') {
                if (this.isDangerousAttributeValue(value)) {
                    console.warn('[Security] Blocked dangerous URL:', value);
                    return;
                }
            }
            
            element.setAttribute(name, value);
        }

        /**
         * Sanitize URL
         * @param {string} url - URL to sanitize
         * @returns {string|null} Sanitized URL or null if dangerous
         */
        sanitizeURL(url) {
            if (typeof url !== 'string') return null;
            
            const trimmed = url.trim().toLowerCase();
            
            // Allow only safe protocols
            const safeProtocols = ['http:', 'https:', 'mailto:', 'tel:', '#'];
            const hasProtocol = safeProtocols.some(p => trimmed.startsWith(p));
            const isRelative = trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../');
            const isHash = trimmed.startsWith('#');
            
            if (!hasProtocol && !isRelative && !isHash) {
                if (url.includes(':')) {
                    console.warn('[Security] Blocked URL with unknown protocol:', url);
                    return null;
                }
            }
            
            // Check for dangerous patterns
            for (const pattern of this.dangerousPatterns) {
                if (pattern.test(url)) {
                    console.warn('[Security] Blocked dangerous URL pattern:', url);
                    return null;
                }
            }
            
            return url;
        }

        /**
         * Validate and sanitize user input
         * @param {string} input - User input
         * @param {Object} options - Validation options
         * @returns {Object} { valid: boolean, sanitized: string, errors: Array }
         */
        validateInput(input, options = {}) {
            const {
                maxLength = 10000,
                minLength = 0,
                pattern = null,
                allowHTML = false,
                trim = true
            } = options;
            
            const errors = [];
            let sanitized = trim ? String(input).trim() : String(input);
            
            // Length checks
            if (sanitized.length < minLength) {
                errors.push(`Input must be at least ${minLength} characters`);
            }
            
            if (sanitized.length > maxLength) {
                sanitized = sanitized.substring(0, maxLength);
                errors.push(`Input truncated to ${maxLength} characters`);
            }
            
            // Pattern check
            if (pattern && !pattern.test(sanitized)) {
                errors.push('Input does not match required pattern');
            }
            
            // HTML handling
            if (!allowHTML) {
                sanitized = this.escapeHTML(sanitized);
            } else {
                sanitized = this.sanitizeHTML(sanitized);
            }
            
            return {
                valid: errors.length === 0,
                sanitized,
                errors
            };
        }

        /**
         * Generate a cryptographically secure random string
         * @param {number} length - String length
         * @returns {string} Random string
         */
        generateNonce(length = 16) {
            const array = new Uint8Array(length);
            crypto.getRandomValues(array);
            return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
        }

        /**
         * Create safe click handler (prevents open redirect)
         * @param {Function} handler - Click handler
         * @returns {Function} Safe handler
         */
        safeClickHandler(handler) {
            return (event) => {
                // Check for suspicious target
                const target = event.target.closest('a');
                if (target?.href) {
                    const safeURL = this.sanitizeURL(target.href);
                    if (!safeURL) {
                        event.preventDefault();
                        console.warn('[Security] Blocked navigation to:', target.href);
                        return;
                    }
                }
                
                return handler(event);
            };
        }

        /**
         * Check CSP compatibility
         * @returns {Object} CSP status
         */
        checkCSP() {
            const cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
            
            return {
                hasCSP: !!cspMeta,
                policy: cspMeta?.content || null,
                inlineScripts: !cspMeta?.content?.includes("'unsafe-inline'") === false,
                recommendation: cspMeta ? 'CSP is configured' : 'Consider adding CSP meta tag'
            };
        }
    }

    // Create singleton instance
    const security = new SecurityUtils();

    // Expose globally
    window.Security = security;

    // Helper functions for common operations
    window.safeHTML = (element, html) => security.safeInnerHTML(element, html);
    window.escapeHTML = (str) => security.escapeHTML(str);
    window.sanitizeHTML = (html) => security.sanitizeHTML(html);

    console.log('✅ Security Utils initialized');

})();
