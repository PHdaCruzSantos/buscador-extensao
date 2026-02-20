console.log("🔍 Smart Search Runner v2.2 injected");

class AdaptiveSearchRunner {
    constructor() {
        this.telemetry = new window.TelemetrySystem('search_runner');
    }

    async detectSiteType() {
        try {
            const allElements = document.querySelectorAll('*');
            const hasShadowDOM = Array.from(allElements).some(el => {
                try {
                    return !!el.shadowRoot;
                } catch {
                    return false;
                }
            });

            const hasReactRoot = !!document.querySelector('[data-reactroot], [data-react-root], #root [data-reactid]');
            const hasVueApp = !!document.querySelector('[data-v-], [data-vue-]');
            const hasAngular = !!document.querySelector('[ng-app], [ng-version]');

            const type = hasReactRoot ? 'react' :
                hasVueApp ? 'vue' :
                    hasAngular ? 'angular' :
                        'traditional';

            await this.telemetry.log('info', `Detected site type: ${type}`);

            return {
                type,
                navigationDelay: (hasReactRoot || hasVueApp) ? 1500 : 800,
                requiresExtraEvents: hasReactRoot || hasVueApp || hasAngular,
                useShadowDOM: hasShadowDOM
            };
        } catch (error) {
            console.warn("Error detecting site type:", error);
            return {
                type: 'traditional',
                navigationDelay: 800,
                requiresExtraEvents: false,
                useShadowDOM: false
            };
        }
    }

    // --- Main World Injection for Platform Detection ---
    async detectECommercePlatform() {
        return new Promise((resolve) => {
            // Quick fallback for hardcoded signatures in isolated world
            const simpleCheck = this.detectECommercePlatformIso();
            if (simpleCheck !== 'unknown') {
                resolve(simpleCheck);
                return;
            }

            // Script Injection to read window variables
            const scriptContent = `
            (function() {
                try {
                    let platform = 'unknown';
                    if (window.vtex || (window.skuJson && window.skuJson_0) || (window.jss && window.jss[0])) platform = 'vtex';
                    else if (window.Shopify) platform = 'shopify';
                    else if (window.Mage || window.requirejs) platform = 'magento'; // requirejs is common in Magento 2
                    else if (window.linx) platform = 'linx';
                    else if (window.LS || window.loja_integrada) platform = 'nuvemshop';
                    
                    window.postMessage({ type: 'PLATFORM_DETECTED', platform: platform }, '*');
                } catch(e) {}
            })();
        `;

            const script = document.createElement('script');
            script.textContent = scriptContent;

            const listener = (event) => {
                if (event.data && event.data.type === 'PLATFORM_DETECTED') {
                    window.removeEventListener('message', listener);
                    script.remove();
                    resolve(event.data.platform);
                }
            };

            window.addEventListener('message', listener);
            (document.head || document.documentElement).appendChild(script);

            // Filesafe timeout: if script blocked by CSP, resolve unknown
            setTimeout(() => {
                window.removeEventListener('message', listener);
                if (script.parentNode) script.remove();
                resolve('unknown');
            }, 500);
        });
    }

    detectECommercePlatformIso() {
        // Basic checks that work even in Isolated World
        if (document.querySelector('vtex-components') || document.querySelector('body[class*="vtex"]')) return 'vtex';
        if (document.querySelector('script[src*="shopify"]')) return 'shopify';
        if (document.querySelector('script[type="text/x-magento-init"]')) return 'magento';
        if (document.querySelector('meta[name="platform"][content="nuvemshop"]')) return 'nuvemshop';
        if (document.querySelector('script[src*="linx"]')) return 'linx';
        if (document.body.classList.contains('woocommerce')) return 'woocommerce';

        return 'unknown';
    }

    async findSearchInput() {
        // 1. Check for learned preference
        const profile = await this.telemetry.getSiteProfile();
        const learnedSelector = profile.preferences?.search_selector;

        if (learnedSelector) {
            try {
                const input = document.querySelector(learnedSelector);
                if (input && this.isValidSearchInput(input)) {
                    await this.telemetry.log('info', `Using learned selector: ${learnedSelector}`);
                    return { input, selector: learnedSelector };
                }
            } catch (e) {
                console.warn("Learned selector failed:", e);
            }
        }

        const domain = window.location.hostname.toLowerCase();

        // Shopee specific
        if (domain.includes('shopee.com.br') || domain.includes('shopee')) {
            const shopeeSelectors = [
                'input[type="search"]',
                'input.shopee-searchbar-input__input',
                'input[placeholder*="Buscar" i]',
                'input[placeholder*="Search" i]',
                '.shopee-searchbar-input input',
                '[class*="searchbar"] input'
            ];

            for (const selector of shopeeSelectors) {
                const input = document.querySelector(selector);
                if (input && this.isValidSearchInput(input)) {
                    console.log(`✅ Found Shopee input with: ${selector}`);
                    return { input, selector };
                }
            }
        }

        // Mercado Livre specific
        if (domain.includes('mercadolivre') || domain.includes('mercadolibre')) {
            const mlSelectors = [
                'input[name="as_word"]',
                'input.nav-search-input',
                'input[placeholder*="Buscar" i]'
            ];

            for (const selector of mlSelectors) {
                const input = document.querySelector(selector);
                if (input && this.isValidSearchInput(input)) {
                    console.log(`✅ Found ML input with: ${selector}`);
                    return { input, selector };
                }
            }
        }

        // Generic selectors
        const selectors = [
            'input[type="search"]',
            'input[name="q"]',
            'input[name="query"]',
            'input[name="search"]',
            'input[name="k"]',
            'input[name="as_word"]',
            'input[name="term"]',
            'input[name="keyword"]',
            'input[placeholder*="buscar" i]',
            'input[placeholder*="pesquisar" i]',
            'input[placeholder*="search" i]',
            'input[role="searchbox"]',
            'input[aria-label*="buscar" i]',
            'input[aria-label*="pesquisar" i]',
            'input[aria-label*="search" i]'
        ];

        for (const selector of selectors) {
            const input = document.querySelector(selector);
            if (input && this.isValidSearchInput(input)) {
                console.log(`✅ Found input with: ${selector}`);
                return { input, selector };
            }
        }

        // Generic heuristic for header input (Common in construction sites)
        const headerInput = document.querySelector('header input[type="text"], header input:not([type])');
        if (headerInput && this.isValidSearchInput(headerInput)) {
            console.log("✅ Found generic header input");
            return { input: headerInput, selector: 'header_input_heuristic' };
        }

        await this.telemetry.log('warn', "No input found with standard selectors, trying heuristic...");
        const input = this.findMostLikelySearchInput();
        return { input, selector: 'heuristic_best_guess' };
    }

    isValidSearchInput(input) {
        if (!input) return false;
        if (input.disabled || input.readOnly) return false;
        if (input.type === 'hidden' || input.type === 'password') return false;

        // Relaxed Validation:
        const style = window.getComputedStyle(input);
        if (style.display === 'none' || style.visibility === 'hidden') return false;

        const rect = input.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) {
            if (!input.offsetParent && rect.width === 0 && rect.height === 0) {
                return false;
            }
        }

        return true;
    }

    findMostLikelySearchInput() {
        const inputs = Array.from(document.querySelectorAll('input[type="text"], input:not([type])'));

        return inputs
            .filter(input => this.isValidSearchInput(input))
            .sort((a, b) => {
                const aRect = a.getBoundingClientRect();
                const bRect = b.getBoundingClientRect();

                const aScore = (1000 - aRect.top) + (aRect.width * 0.5);
                const bScore = (1000 - bRect.top) + (bRect.width * 0.5);

                return bScore - aScore;
            })[0];
    }

    async expandSearchInterface() {
        console.log("🔍 Attempting to expand hidden search interface...");

        const candidates = [
            'button[aria-label*="busca" i]',
            'button[aria-label*="search" i]',
            'button[aria-label="Abrir busca"]',
            '[data-id="search-button"]',
            '[data-testid="search-toggle"]',
            'a[href*="busca"] .fa-search',
            '.fa-search',
            '.search-icon',
            '.icon-search',
            'svg[class*="search"]',
            'svg[class*="lupa"]',
            // Generic heuristic for icons
            'header svg',
            'header [role="button"]',
            'header .material-icons',
            'header .icon'
        ];

        for (const selector of candidates) {
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
                // Ignore if too big (likely not an icon)
                if (el.offsetWidth > 100 || el.offsetHeight > 100) continue;

                const clickable = el.tagName === 'BUTTON' || el.tagName === 'A' ? el : el.closest('button, a, div[role="button"]');

                if (clickable && clickable.offsetParent !== null) {
                    console.log(`Potential search toggle found: ${selector}`);
                    clickable.click();

                    await new Promise(r => setTimeout(r, 800));

                    const inputs = Array.from(document.querySelectorAll('input[type="search"], input[type="text"]'));
                    const visibleInput = inputs.find(i => {
                        const rect = i.getBoundingClientRect();
                        return rect.width > 20 && rect.height > 20 && i.offsetParent !== null;
                    });

                    if (visibleInput) {
                        console.log("✅ Search interface expanded!");
                        return true;
                    }
                }
            }
        }
        return false;
    }

    async fillInput(input, query, profile) {
        try {
            input.focus();
            await new Promise(r => setTimeout(r, 200));

            input.value = '';

            if (profile.requiresExtraEvents || true) {
                const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                    window.HTMLInputElement.prototype,
                    "value"
                )?.set;

                for (let i = 0; i < query.length; i++) {
                    const char = query[i];
                    const currentValue = query.substring(0, i + 1);

                    input.dispatchEvent(new KeyboardEvent('keydown', { key: char, code: `Key${char.toUpperCase()}`, bubbles: true }));
                    input.dispatchEvent(new KeyboardEvent('keypress', { key: char, code: `Key${char.toUpperCase()}`, bubbles: true }));

                    if (nativeInputValueSetter) {
                        nativeInputValueSetter.call(input, currentValue);
                    } else {
                        input.value = currentValue;
                    }

                    input.dispatchEvent(new InputEvent('input', {
                        bubbles: true,
                        data: char,
                        inputType: 'insertText'
                    }));

                    input.dispatchEvent(new KeyboardEvent('keyup', { key: char, code: `Key${char.toUpperCase()}`, bubbles: true }));

                    await new Promise(r => setTimeout(r, 50));
                }
            } else {
                const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                    window.HTMLInputElement.prototype,
                    "value"
                )?.set;

                if (nativeInputValueSetter) {
                    nativeInputValueSetter.call(input, query);
                } else {
                    input.value = query;
                }

                input.dispatchEvent(new Event("input", { bubbles: true }));
            }

            input.dispatchEvent(new Event("change", { bubbles: true }));
            input.dispatchEvent(new Event("blur", { bubbles: true })); // React often commits on blur!

        } catch (e) {
            console.warn("Error filling input:", e);
        }
    }

    async trySubmit(input) {
        const methods = [
            // 1. Click specific button (Best for React)
            () => {
                const form = input.closest("form");
                if (form) {
                    const btn = form.querySelector("button[type='submit'], input[type='submit'], button[aria-label*='buscar' i], button[aria-label*='search' i]");
                    if (btn) {
                        console.log("✅ Found submit button");
                        btn.click();
                        return true;
                    }
                }
                return false;
            },

            // 2. Click Sibling Button
            () => {
                let sibling = input.nextElementSibling;
                let depth = 0;
                while (sibling && depth < 3) {
                    if (sibling.tagName === 'BUTTON' || sibling.querySelector('button') || sibling.tagName === 'A') {
                        const innerT = sibling.innerText.toLowerCase();
                        const aria = (sibling.getAttribute('aria-label') || '').toLowerCase();
                        if (innerT.includes('buscar') || aria.includes('search') || sibling.querySelector('svg')) {
                            const btn = sibling.tagName === 'BUTTON' || sibling.tagName === 'A' ? sibling : sibling.querySelector('button');
                            console.log("✅ Found sibling search button");
                            btn.click();
                            return true; // Assume click works, don't fallback to submit() immediately
                        }
                    }
                    sibling = sibling.nextElementSibling;
                    depth++;
                }
                return false;
            },

            // 3. Enter Key (Universal fallback)
            async () => {
                console.log("✅ Simulating Enter key");

                const eventOptions = {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true,
                    view: window
                };

                input.focus();
                input.dispatchEvent(new KeyboardEvent('keydown', eventOptions));
                input.dispatchEvent(new KeyboardEvent('keypress', eventOptions));
                input.dispatchEvent(new KeyboardEvent('keyup', eventOptions));
                input.dispatchEvent(new Event("change", { bubbles: true }));

                return true;
            },

            // 4. Form Submit (Risky for React, use as last resort)
            () => {
                const form = input.closest("form");
                if (form) {
                    console.log("⚠️ Submitting form directly (Last resort)");
                    form.requestSubmit ? form.requestSubmit() : form.submit();
                    return true;
                }
                return false;
            }
        ];

        for (const method of methods) {
            try {
                const result = await method(); // Await in case it's async
                if (result) {
                    await new Promise(r => setTimeout(r, 800)); // Wait a bit more for React to react
                    return true; // Don't try other methods if one claims success
                }
            } catch (e) {
                console.warn("Submit method failed:", e);
            }
        }

        return false;
    }

    // --- Smart Wait for Navigation ---
    async waitForNavigation(baseDelay) {
        // 🛡️ Robust SPA Wait: handles URL, Title, and significant DOM mutations
        const initialUrl = window.location.href;
        const initialTitle = document.title;

        console.log("⏳ Waiting for navigation or content update...");

        return new Promise((resolve) => {
            let attempts = 0;
            // Wait up to 10 seconds (20 * 500ms)
            const maxAttempts = 20;

            // 1. DOM Mutation Logic
            let mutationScore = 0;
            const observer = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    if (m.addedNodes.length > 0) {
                        for (const node of m.addedNodes) {
                            // Score based on element size/relevance
                            if (node.nodeType === 1) {
                                // Give high score to things that look like products
                                if (node.classList?.value.includes('product') || node.classList?.value.includes('item')) {
                                    mutationScore += 5;
                                } else {
                                    mutationScore += 1;
                                }
                            }
                        }
                    }
                }
            });

            observer.observe(document.body, { childList: true, subtree: true });

            // 2. Polling for URL/Title/Mutation Threshold
            const poll = setInterval(async () => {
                attempts++;
                const newUrl = window.location.href;
                const newTitle = document.title;

                // A. Explicit Navigation Success
                if (newUrl !== initialUrl || newTitle !== initialTitle) {
                    clearInterval(poll);
                    observer.disconnect();
                    await this.telemetry.log('success', "Navigation detected via URL/Title Change");
                    resolve(true);
                    return;
                }

                // B. Indirect Success (Massive DOM Change)
                if (mutationScore > 20) {
                    clearInterval(poll);
                    observer.disconnect();
                    await this.telemetry.log('success', "Navigation detected via significant DOM mutations (SPA)");
                    resolve(true);
                    return;
                }

                // C. Timeout / Give Up
                if (attempts >= maxAttempts) {
                    clearInterval(poll);
                    observer.disconnect();

                    // Final Check: If ANY mutation happened, let's try scraping anyway
                    if (mutationScore > 5) {
                        await this.telemetry.log('warn', "URL unchanged, but some DOM activity detected. Proceeding.");
                        resolve(true);
                    } else {
                        console.warn("⚠️ Navigation timeout. No signals detected.");
                        // Fallback: If we are not on the exact same generic URL, resolve true to try.
                        resolve(false);
                    }
                }
            }, 500); // Check every 500ms
        });
    }

    async fallbackRedirect(query, platform = 'unknown') {
        try {
            await this.telemetry.log('warn', `Using fallback URL redirection (Platform: ${platform})`);
            const origin = window.location.origin;
            const encoded = encodeURIComponent(query);

            // 1. Explicit Domain Overrides (Highest Priority for known issues)
            const domain = window.location.hostname.toLowerCase();
            if (domain.includes('leroymerlin')) {
                window.location.href = `${origin}/search?q=${encoded}`;
                return;
            }

            // Optimized VTEX Intelligent Search (Obramax, Telhanorte)
            // Pattern: /term?_q=term&map=ft
            if (domain.includes('obramax') || domain.includes('telhanorte')) {
                window.location.href = `${origin}/${encoded}?_q=${encoded}&map=ft`;
                return;
            }

            if (domain.includes('joli')) {
                // Joli (VTEX IO) also often works with direct path, but let's test the map=ft pattern if needed later.
                // For now keeping direct path as it was working or falling back to general.
                window.location.href = `${origin}/${encoded}`;
                return;
            }

            // 2. Platform-specific patterns
            const platformPatterns = {
                'vtex': `${origin}/${encoded}`, // Default to path for VTEX IO
                'magento': `${origin}/catalogsearch/result/?q=${encoded}`,
                'shopify': `${origin}/search?q=${encoded}`,
                'woocommerce': `${origin}/?s=${encoded}&post_type=product`,
                'nuvemshop': `${origin}/search/?q=${encoded}`,
                'linx': `${origin}/busca?q=${encoded}`
            };

            if (platform !== 'unknown' && platformPatterns[platform]) {
                window.location.href = platformPatterns[platform];
                return;
            }

            // 3. Hardcoded Legacy domains
            const patterns = {
                'shopee': `${origin}/search?keyword=${encoded}`,
                'aliexpress': `${origin}/wholesale?SearchText=${encoded}`,
                'kabum': `${origin}/busca/${encoded}`,
                'magalu': `${origin}/busca/${encoded}`,
                'magazineluiza': `${origin}/busca/${encoded}`,
                'mercadolivre': `${origin}/jm/search?as_word=${encoded}`,
                'mercadolibre': `${origin}/jm/search?as_word=${encoded}`,
                'amazon': `${origin}/s?k=${encoded}`,
                'ebay': `${origin}/sch/i.html?_nkw=${encoded}`,
                'walmart': `${origin}/search?q=${encoded}`,
            };

            for (const [key, url] of Object.entries(patterns)) {
                if (origin.toLowerCase().includes(key)) {
                    window.location.href = url;
                    return;
                }
            }

            // 4. Generic Fallback
            const genericUrl = origin.includes('.br')
                ? `${origin}/busca?q=${encoded}`
                : `${origin}/search?q=${encoded}`;

            window.location.href = genericUrl;

        } catch (error) {
            await this.telemetry.log('error', `Redirect failed: ${error.message}`);
            chrome.runtime.sendMessage({
                type: "SEARCH_ERROR",
                url: window.location.href,
                error: error.message
            });
        }
    }

    async checkIs404() {
        const title = document.title.toLowerCase();
        const h1 = document.querySelector('h1')?.innerText?.toLowerCase() || '';
        const bodyText = document.body.innerText.substring(0, 500).toLowerCase();

        const indicators = [
            '404',
            'not found',
            'não encontrada',
            'não encontramos',
            'página não existe',
            'oops',
            'ops'
        ];

        if (indicators.some(i => title.includes(i) || h1.includes(i))) {
            await this.telemetry.log('warn', "404/Not Found detected via Title/H1");
            return true;
        }

        return false;
    }

    async tryVtexApiRecovery(query) {
        try {
            const url = `/api/io/_v/api/intelligent-search/product_search/${encodeURIComponent(query)}?page=0&count=50`;
            const response = await fetch(url, {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            if (!response.ok) return null;
            const data = await response.json();

            if (data && data.products && data.products.length > 0) {
                return data.products.map(p => {
                    let highestPrice = 0;
                    if (p.priceRange && p.priceRange.sellingPrice && p.priceRange.sellingPrice.highPrice !== undefined) {
                        highestPrice = p.priceRange.sellingPrice.highPrice || p.priceRange.sellingPrice.lowPrice || 0;
                    }

                    let image = 'https://via.placeholder.com/150?text=No+Image';
                    if (p.items && p.items[0] && p.items[0].images && p.items[0].images[0] && p.items[0].images[0].imageUrl) {
                        image = p.items[0].images[0].imageUrl;
                    }

                    return {
                        title: p.productName || 'Produto',
                        price: highestPrice.toString(),
                        currency: 'BRL',
                        image: image,
                        url: p.link ? `${window.location.origin}${p.link}` : window.location.href,
                        source: 'vtex-api-rescue'
                    };
                });
            }
        } catch (e) {
            console.warn("VTEX API Rescue fetch failed:", e);
        }
        return null;
    }

    async performSearch(query) {
        const TIMEOUT_MS = 30000;

        // --- 404 RESCUE CHECK ---
        const is404 = await this.checkIs404();
        const currentStrategy = sessionStorage.getItem('antigravity_retry_strategy') || 'DEFAULT';

        if (is404) {
            console.log(`🚑 404 Detected. Current Strategy: ${currentStrategy}. Initiating Rescue...`);

            if (currentStrategy === 'DEFAULT') {
                // 1. Local Search Bar
                const searchResult = await this.findSearchInput();
                if (searchResult && searchResult.input) {
                    console.log("✅ Found search bar on 404 page. Recovering locally.");
                    // Proceed with standard DOM flow...
                } else {
                    // 2. Try API Directly (Silent Recovery)
                    console.log("⚡ Attempting VTEX Intelligent Search API recovery...");
                    const apiData = await this.tryVtexApiRecovery(query);
                    if (apiData && apiData.length > 0) {
                        console.log(`✅ Recovered via API! Found ${apiData.length} products.`);
                        chrome.runtime.sendMessage({
                            type: "SEARCH_RESULTS",
                            url: window.location.href,
                            results: apiData
                        });
                        chrome.runtime.sendMessage({ type: "SEARCH_COMPLETE", url: window.location.href });
                        sessionStorage.removeItem('antigravity_retry_strategy');
                        return; // Halt standard DOM search flow
                    }

                    console.warn("❌ API recovery failed. Redirecting using VTEX URL Pattern.");
                    // 3. VTEX URL Pattern Fallback
                    sessionStorage.setItem('antigravity_retry_query', query);
                    sessionStorage.setItem('antigravity_retry_strategy', 'VTEX_URL');
                    window.location.href = `${window.location.origin}/${encodeURIComponent(query)}?_q=${encodeURIComponent(query)}&map=ft`;
                    return;
                }
            } else if (currentStrategy === 'VTEX_URL') {
                console.warn("❌ VTEX URL pattern resulted in 404. Redirecting to Home.");
                // 4. Home Page Fallback
                sessionStorage.setItem('antigravity_retry_query', query);
                sessionStorage.setItem('antigravity_retry_strategy', 'HOME_RETRY');
                window.location.href = window.location.origin;
                return;
            } else if (currentStrategy === 'HOME_RETRY') {
                console.error("❌ All 404 rescue strategies exhausted.");
                sessionStorage.removeItem('antigravity_retry_strategy');
            }
        } else {
            // Not a 404, we made it to a valid page.
            sessionStorage.removeItem('antigravity_retry_strategy');
        }

        const searchPromise = async () => {
            try {
                const domain = window.location.hostname;
                await this.telemetry.log('info', `Starting search for: "${query}"`);

                const siteType = await this.detectSiteType();
                const platform = await this.detectECommercePlatform(); // Now uses Main World Injection
                await this.telemetry.log('info', `Detected platform: ${platform}`);

                let searchResult = await this.findSearchInput();

                if (!searchResult || !searchResult.input) {
                    const expanded = await this.expandSearchInterface();
                    if (expanded) {
                        await this.telemetry.log('info', 'Search interface expanded successfully');
                        searchResult = await this.findSearchInput();
                    }
                }

                if (!searchResult || !searchResult.input) {
                    await this.telemetry.log('warn', "No search input found (even after expansion)");
                    this.fallbackRedirect(query, platform);
                    return;
                }

                const { input, selector } = searchResult;
                await this.telemetry.log('info', `Using input selector: ${selector}`);

                await this.fillInput(input, query, siteType);

                await new Promise(r => setTimeout(r, 300));

                const submitted = await this.trySubmit(input);

                if (!submitted) {
                    await this.telemetry.log('warn', "Submit failed, forcing fallback");
                    this.fallbackRedirect(query, platform);
                    return;
                }

                // Smart Wait
                const navigated = await this.waitForNavigation(siteType.navigationDelay);

                if (!navigated) {
                    await this.telemetry.log('warn', "Navigation timeout, forcing fallback");
                    this.fallbackRedirect(query, platform);
                } else {
                    if (selector !== 'heuristic_best_guess') {
                        await this.telemetry.learn('search_selector', selector);
                    }
                }
            } catch (error) {
                await this.telemetry.log('error', `Critical error in performSearch: ${error.message}`);
                try {
                    const platform = await this.detectECommercePlatform();
                    this.fallbackRedirect(query, platform);
                } catch (fallbackError) {
                    chrome.runtime.sendMessage({
                        type: "SEARCH_ERROR",
                        url: window.location.href,
                        error: error.message
                    });
                }
            }
        };

        const timeoutPromise = new Promise(resolve => {
            setTimeout(async () => {
                await this.telemetry.log('warn', `Global search timeout (${TIMEOUT_MS}ms) exceeded. Forcing fallback.`);
                const platform = await this.detectECommercePlatform().catch(() => 'unknown');
                this.fallbackRedirect(query, platform);
                resolve('timeout');
            }, TIMEOUT_MS);
        });

        await Promise.race([searchPromise(), timeoutPromise]);
    }
}

const searchRunner = new AdaptiveSearchRunner();

// --- INITIALIZATION / RETRY LOGIC ---
(async function init() {
    const retryQuery = sessionStorage.getItem('antigravity_retry_query');
    if (retryQuery) {
        console.log("🔄 Found pending retry query:", retryQuery);
        sessionStorage.removeItem('antigravity_retry_query');

        // Short delay to ensure page is interactive
        await new Promise(r => setTimeout(r, 1500));
        searchRunner.performSearch(retryQuery);
    }
})();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "PERFORM_SEARCH") {
        searchRunner.performSearch(message.query);
    }
});
