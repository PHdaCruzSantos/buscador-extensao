console.log("🤖 Smart Scraper v3.1 injected");

// ============================================
// HELPER FUNCTIONS
// ============================================

function removeDuplicates(list) {
    const map = new Map();
    list.forEach(p => {
        if (!p.title) return;
        const key = p.url || p.title;
        if (!map.has(key)) map.set(key, p);
    });
    return Array.from(map.values());
}

function findBestImage(el) {
    const images = Array.from(el.querySelectorAll('img'));
    if (el.tagName === 'IMG') images.push(el);

    for (const img of images) {
        // 1. Try standard src
        if (img.src && !img.src.includes('data:image') && !img.src.includes('placeholder')) return img.src;
        // 2. Try lazy loading attributes
        if (img.dataset.src && !img.dataset.src.includes('data:image')) return img.dataset.src;
        if (img.dataset.lazy && !img.dataset.lazy.includes('data:image')) return img.dataset.lazy;
        if (img.srcset) {
            const parts = img.srcset.split(',');
            const largest = parts[parts.length - 1].split(' ')[0];
            if (!largest.includes('data:image')) return largest;
        }
    }

    // 3. Try background image on the element itself or children
    const withBg = [el, ...el.querySelectorAll('div, span, a')];
    for (const node of withBg) {
        const style = window.getComputedStyle(node);
        if (style.backgroundImage && style.backgroundImage !== 'none') {
            const url = style.backgroundImage.slice(4, -1).replace(/["']/g, "");
            if (url.startsWith('http')) return url;
        }
    }

    const firstImg = el.querySelector('img');
    return firstImg ? firstImg.src : null; // Fallback
}

function cleanPrice(text) {
    if (!text) return null;
    // Matches R$ 1.234,56 even if followed by /m², cada, etc.
    const match = text.match(/R\$\s*(\d{1,3}(?:\.?\d{3})*,\d{2})/);
    return match ? match[1].replace(/\./g, '').replace(',', '.') : null;
}

// ============================================
// STRATEGY BASE CLASS
// ============================================

class Strategy {
    constructor(name) {
        this.name = name;
    }

    execute() {
        throw new Error("Method 'execute' must be implemented.");
    }
}

// ============================================
// ESTRATÉGIA 1: JSON-LD (Alta Prioridade)
// ============================================

class JsonLdStrategy extends Strategy {
    constructor() {
        super('json-ld');
    }

    execute() {
        const results = [];
        const scripts = document.querySelectorAll('script[type="application/ld+json"]');

        scripts.forEach(script => {
            try {
                const data = JSON.parse(script.innerText);
                const items = Array.isArray(data) ? data : [data];

                items.forEach(item => {
                    if (item['@type'] === 'Product') {
                        this.extract(item, results);
                    }

                    if (item['@type'] === 'ItemList' && item.itemListElement) {
                        item.itemListElement.forEach(listItem => {
                            const product = listItem.item || listItem;
                            if (product['@type'] === 'Product') {
                                this.extract(product, results);
                            }
                        });
                    }
                });
            } catch (e) { /* ignore parse errors */ }
        });
        return results;
    }

    extract(item, results) {
        if (!item.name) return;
        results.push({
            title: item.name,
            price: item.offers?.price || item.offers?.lowPrice,
            currency: item.offers?.priceCurrency || 'BRL',
            image: Array.isArray(item.image) ? item.image[0] : item.image,
            url: item.url || window.location.href,
            source: this.name
        });
    }
}

// ============================================
// ESTRATÉGIA 2: MICRODATA
// ============================================

class MicrodataStrategy extends Strategy {
    constructor() {
        super('microdata');
    }

    execute() {
        const results = [];
        const items = document.querySelectorAll('[itemtype*="schema.org/Product"]');

        items.forEach(item => {
            const getProp = (prop) => {
                const el = item.querySelector(`[itemprop='${prop}']`);
                return el?.content || el?.innerText || el?.src;
            };

            const title = getProp('name');
            // Try to use helper for better image finding
            const image = findBestImage(item) || getProp('image');
            const url = item.querySelector("a[itemprop='url']")?.href || window.location.href;

            let price = getProp('price');
            let currency = getProp('priceCurrency');

            if (!price) {
                const offer = item.querySelector("[itemprop='offers']");
                if (offer) {
                    price = offer.querySelector("[itemprop='price']")?.content ||
                        offer.querySelector("[itemprop='price']")?.innerText;
                    currency = offer.querySelector("[itemprop='priceCurrency']")?.content;
                }
            }

            if (title && price) {
                const cleanedPrice = cleanPrice(price);
                if (cleanedPrice) {
                    results.push({
                        title: title.trim(),
                        price: cleanedPrice,
                        currency: currency || 'BRL',
                        image,
                        url,
                        source: this.name
                    });
                }
            }
        });

        return results;
    }
}

// ============================================
// ESTRATÉGIA 3: META TAGS
// ============================================

class MetaTagsStrategy extends Strategy {
    constructor() {
        super('meta-tags');
    }

    execute() {
        const results = [];
        const getMeta = (name) =>
            document.querySelector(`meta[property='${name}'], meta[name='${name}']`)?.content;

        const title = getMeta('og:title') || getMeta('twitter:title');
        const image = getMeta('og:image') || getMeta('twitter:image');
        const url = getMeta('og:url') || window.location.href;
        const price = getMeta('product:price:amount') || getMeta('price') || getMeta('og:price:amount');
        const currency = getMeta('product:price:currency') || getMeta('currency') || 'BRL';

        if (title && price) {
            results.push({
                title,
                price,
                currency,
                image,
                url,
                source: this.name
            });
        }

        return results;
    }
}

// ============================================
// ESTRATÉGIA 4: SELETORES ESPECÍFICOS
// ============================================

class SpecificSelectorsStrategy extends Strategy {
    constructor() {
        super('specific-selectors');
    }

    execute() {
        const results = [];
        const url = window.location.href.toLowerCase();

        if (url.includes('shopee')) {
            this.scrapeShopee(results);
        } else if (url.includes('mercadolivre') || url.includes('mercadolibre')) {
            this.scrapeMercadoLivre(results);
        } else if (url.includes('amazon')) {
            this.scrapeAmazon(results);
        } else if (url.includes('kabum')) {
            this.scrapeKabum(results);
        } else if (url.includes('magalu') || url.includes('magazineluiza')) {
            this.scrapeMagazineLuiza(results);
        }

        return results;
    }

    scrapeShopee(results) {
        const items = document.querySelectorAll('[data-sqe="item"], .shopee-search-item-result__item');
        items.forEach(el => {
            const title = el.querySelector('[data-sqe="name"] > div, .ie3A\\+n, .Cve6sh')?.innerText;
            const price = el.querySelector('[data-sqe="name"] + div > div, .ZEgDH9, .hpDKMN')?.innerText;
            const link = el.querySelector('a')?.href;
            const img = el.querySelector('img')?.src;

            if (title && price) {
                results.push({
                    title,
                    price: price.replace(/[^0-9,]/g, ''),
                    currency: 'BRL',
                    image: img,
                    url: link,
                    source: 'shopee'
                });
            }
        });
    }

    scrapeMercadoLivre(results) {
        const items = document.querySelectorAll('.ui-search-layout__item, .poly-card, li.ui-search-layout__item');
        items.forEach(el => {
            const title = el.querySelector('.ui-search-item__title, .poly-component__title, h2.ui-search-item__title')?.innerText;
            const priceContainer = el.querySelector('.ui-search-price__part--medium, .poly-price__current, .andes-money-amount-combo__main-container');
            const priceFraction = priceContainer?.querySelector('.andes-money-amount__fraction')?.innerText;
            const permalink = el.querySelector('.ui-search-link, a')?.href;
            const img = el.querySelector('img.ui-search-result-image__element, img')?.src;

            if (title && priceFraction) {
                results.push({
                    title,
                    price: priceFraction.replace(/\D/g, ''),
                    currency: 'BRL',
                    image: img,
                    url: permalink,
                    source: 'mercadolivre'
                });
            }
        });
    }

    scrapeAmazon(results) {
        const items = document.querySelectorAll('[data-component-type="s-search-result"], .s-result-item');
        items.forEach(el => {
            const title = el.querySelector('h2 a span, .a-text-normal')?.innerText;
            const price = el.querySelector('.a-price-whole, .a-price .a-offscreen')?.innerText;
            const link = el.querySelector('h2 a, .a-link-normal')?.href;
            const img = el.querySelector('img.s-image')?.src;

            if (title && price) {
                results.push({
                    title,
                    price: price.replace(/[^0-9,]/g, ''),
                    currency: 'BRL',
                    image: img,
                    url: link,
                    source: 'amazon'
                });
            }
        });
    }

    scrapeKabum(results) {
        const items = document.querySelectorAll('.productCard, [class*="productCard"]');
        items.forEach(el => {
            const title = el.querySelector('.nameCard, [class*="nameCard"]')?.innerText;
            const price = el.querySelector('.priceCard, [class*="priceCard"]')?.innerText;
            const link = el.querySelector('a')?.href;
            const img = el.querySelector('img')?.src;

            if (title && price) {
                results.push({
                    title,
                    price: price.replace(/[^0-9,]/g, ''),
                    currency: 'BRL',
                    image: img,
                    url: link,
                    source: 'kabum'
                });
            }
        });
    }

    scrapeMagazineLuiza(results) {
        // Updated selectors for 2024/2025 Magalu React structure
        const items = document.querySelectorAll('[data-testid="product-card-container"], [data-testid="product-card-content"], [data-testid="product-list-item"]');

        items.forEach(el => {
            const title = el.querySelector('[data-testid="product-title"], h2, h3')?.innerText;

            // Price often in "R$ 100,00" format inside a specific testid
            const priceEl = el.querySelector('[data-testid="price-value"], [data-testid="product-price"], .sc-kpDqfm');
            const priceRaw = priceEl?.innerText || "";
            const priceMatch = priceRaw.match(/R\$\s*(\d{1,3}(?:\.?\d{3})*,\d{2})/);
            const price = priceMatch ? priceMatch[1] : null;

            const link = el.querySelector('a')?.href;
            const img = el.querySelector('img')?.src;

            if (title && price) {
                results.push({
                    title: title.trim(),
                    price: price.replace(/\./g, '').replace(',', '.'),
                    currency: 'BRL',
                    image: img,
                    url: link,
                    source: 'magazineluiza'
                });
            }
        });
    }
}

// ============================================
// ESTRATÉGIA 5: VTEX IO (NOVA - 3.1!)
// ============================================

class VtexIoStrategy extends Strategy {
    constructor() {
        super('vtex-io');
    }

    execute() {
        const results = [];
        // Seletores comuns do VTEX IO (mais genéricos)
        // Telhanorte/Joli costumam usar vtex-product-summary...
        const containerSelector = '[class*="vtex-product-summary-2-x-element"], [class*="product-summary"], .shelf-item, [class*="vtex-search-result-3-x-galleryItem"]';

        const items = document.querySelectorAll(containerSelector);

        items.forEach(el => {
            // Título: Tenta varios
            const titleEl = el.querySelector('[class*="productBrand"], [class*="brandName"], h3, .name');
            const title = titleEl?.innerText;

            // Preço
            const priceEl = el.querySelector('[class*="currencyContainer"], [class*="sellingPrice"], .price, [class*="price-"]');
            const priceRaw = priceEl?.innerText || "";

            // Fix: Picks the FIRST valid price in the string (avoids concatenated installment prices)
            const price = cleanPrice(priceRaw);

            // Link
            const linkEl = el.querySelector('a[class*="clearLink"], a');
            const url = linkEl?.href || window.location.href;

            // Imagem
            const image = findBestImage(el);

            if (title && price) {
                // Filter out non-product lookalikes (too short title)
                if (title.length < 5) return;

                results.push({
                    title: title.trim(),
                    price: price, // Already cleaned
                    currency: 'BRL',
                    image,
                    url,
                    source: this.name
                });
            }
        });

        return results;
    }
}


// ============================================
// ESTRATÉGIA 6: CLUSTERING VISUAL (2.0)
// ============================================

class VisualClusteringStrategy extends Strategy {
    constructor() {
        super('visual-clustering');
    }

    execute() {
        const clusters = this.findClusters();
        const bestCluster = this.pickBestCluster(clusters);

        if (!bestCluster) return [];

        return bestCluster.elements.map(el => this.extractFromElement(el))
            .filter(p => this.validateProduct(p));
    }

    findClusters() {
        const allElements = document.querySelectorAll('*');
        const clusters = new Map();

        allElements.forEach(el => {
            if (el.offsetWidth < 50 || el.offsetHeight < 50) return;

            const signature = el.tagName + '>' + (el.className.baseVal || el.className || '');
            if (!clusters.has(signature)) {
                clusters.set(signature, []);
            }
            clusters.get(signature).push(el);
        });

        const candidates = [];
        clusters.forEach((elements, signature) => {
            if (elements.length >= 3 && elements.length <= 60) {
                candidates.push({ signature, elements });
            }
        });

        return candidates;
    }

    pickBestCluster(clusters) {
        let bestScore = 0;
        let bestCluster = null;

        for (const cluster of clusters) {
            let score = 0;
            let totalPrices = 0;
            let totalImages = 0;
            let totalLinks = 0;

            const sample = cluster.elements.slice(0, 5);

            for (const el of sample) {
                if (this.hasPrice(el)) totalPrices++;
                if (this.hasImage(el)) totalImages++;
                if (this.hasLink(el)) totalLinks++;
            }

            const density = sample.length;
            if (totalPrices / density > 0.6) score += 5;
            if (totalImages / density > 0.8) score += 3;
            if (totalLinks / density > 0.8) score += 2;

            const el = cluster.elements[0];
            if (el.offsetWidth > window.innerWidth * 0.9) score -= 5;

            if (score > bestScore) {
                bestScore = score;
                bestCluster = cluster;
            }
        }

        return bestScore > 4 ? bestCluster : null;
    }

    hasPrice(el) {
        const priceRegex = /R\$\s*\d+/;
        return priceRegex.test(el.innerText);
    }

    hasImage(el) {
        return !!el.querySelector('img');
    }

    hasLink(el) {
        return !!el.querySelector('a') || el.tagName === 'A';
    }

    extractFromElement(el) {
        return {
            title: this.extractTitle(el),
            price: this.extractPrice(el),
            currency: 'BRL',
            image: this.extractImage(el),
            url: this.extractUrl(el),
            source: this.name
        };
    }

    extractTitle(el) {
        const headings = el.querySelectorAll('h2, h3, h4, .title, [class*="title"], [class*="name"]');
        for (const h of headings) {
            if (h.innerText.length > 5) return h.innerText;
        }

        const links = el.querySelectorAll('a');
        for (const a of links) {
            if (a.innerText.length > 10) return a.innerText;
        }

        return '';
    }

    extractPrice(el) {
        const text = el.innerText;
        return cleanPrice(text);
    }

    extractImage(el) {
        return findBestImage(el);
    }

    extractUrl(el) {
        const a = el.querySelector('a') || (el.tagName === 'A' ? el : null);
        return a ? a.href : window.location.href;
    }

    validateProduct(p) {
        return p.title && p.price && p.title.length > 5;
    }
}

// ============================================
// STRATEGY MANAGER
// ============================================

class StrategyManager {
    constructor() {
        this.strategies = [
            new JsonLdStrategy(),
            new MicrodataStrategy(),
            new MetaTagsStrategy(),
            new SpecificSelectorsStrategy(),
            new VtexIoStrategy(), // NEW: VTEX Support
            new VisualClusteringStrategy()
        ];
        this.domain = window.location.hostname;
        this.telemetry = new window.TelemetrySystem('scraper');
    }

    async executeAll() {
        const profile = await this.telemetry.getSiteProfile();
        const pref = profile.preferences?.scraping_strategy;

        // 1. Tentar estratégia preferida
        if (pref) {
            const strategy = this.strategies.find(s => s.name === pref);
            if (strategy) {
                await this.telemetry.log('info', `Trying preferred strategy: ${pref}`);
                try {
                    const results = strategy.execute();
                    if (results.length > 0) {
                        await this.telemetry.log('success', `Preferred strategy found ${results.length} products`);
                        return removeDuplicates(results);
                    }
                } catch (e) {
                    await this.telemetry.log('warn', `Preferred strategy failed: ${e.message}`);
                }
            }
        }

        // 2. Competição entre todas
        await this.telemetry.log('info', "Running all strategies...");
        let allResults = [];
        let bestStrategy = null;
        let maxCount = 0;

        for (const strategy of this.strategies) {
            try {
                const results = strategy.execute();
                const count = results.length;

                if (count > 0) {
                    allResults = [...allResults, ...results];
                    if (count > maxCount) {
                        maxCount = count;
                        bestStrategy = strategy.name;
                    }
                }
            } catch (e) {
                console.error(`Strategy ${strategy.name} failed:`, e);
            }
        }

        // 3. Aprender
        if (bestStrategy && bestStrategy !== pref) {
            await this.telemetry.learn('scraping_strategy', bestStrategy);
        }

        if (allResults.length === 0) {
            await this.telemetry.log('warn', "No results found with any strategy");
        } else {
            await this.telemetry.log('info', `Total unique products found: ${allResults.length}`);
        }

        return removeDuplicates(allResults);
    }
}

// ============================================
// ORQUESTRADOR
// ============================================

class ScraperOrchestrator {
    constructor() {
        this.strategies = new StrategyManager();
        this.observer = null;
        this.state = {
            isScraping: false,
            hasCompletedInitialScrape: false,
            scrapCount: 0,
            lastResults: []
        };
    }

    start() {
        console.log("🚀 Orchestrator started");
        this.runInitialScrape();
        this.setupSafetyTimeout();
    }

    async runInitialScrape() {
        await this.waitForPageReady();
        await this.runScrape();
    }

    waitForPageReady() {
        return new Promise(resolve => {
            if (document.readyState === 'complete') {
                setTimeout(resolve, 1000);
            } else {
                window.addEventListener('load', () => {
                    setTimeout(resolve, 10000);
                }, { once: true });
            }
        });
    }

    setupSafetyTimeout() {
        setTimeout(() => {
            if (!this.state.hasCompletedInitialScrape) {
                console.warn("⏱️ Safety timeout reached");
                this.reportComplete();
                this.observer?.disconnect();
            }
        }, 15000);
    }

    // --- SAFE GUARD TO PREVENT HOME PAGE SCRAPING ---
    isSafeToScrape() {
        const href = window.location.href;
        const pathname = window.location.pathname;
        const search = window.location.search;

        // 1. Ignorar Home Page Limpa (e.g. site.com ou site.com/)
        if ((pathname === '/' || pathname === '') && search === '') return false;

        // 2. Permitir se tiver params de busca OU path que parece busca
        const indicators = ['search', 'busca', 'q=', 'k=', 'query=', 'pesquisa', 'lista', 'categoria', 'promocao', 'ofertas'];
        if (indicators.some(i => href.toLowerCase().includes(i))) return true;

        // 3. Permitir paths diretos se tiverem conteúdo (fallback Joli/Telhanorte)
        // Ex: site.com/torneira (pathname = /torneira)
        if (pathname.length > 3 && pathname.split('/').length >= 2) {
            // Aceita paths como /torneira, /celular, mas recusa /conta, /login se necessário
            // Por enquanto, ser permissivo é melhor que bloquear busca válida
            return true;
        }

        console.warn("⚠️ Skipping scrape on likely homepage/irrelevent page");
        return false;
    }

    async runScrape() {
        if (this.state.isScraping) return;

        // Apply Safety Check
        if (!this.isSafeToScrape()) {
            // Only log warning once
            if (this.state.scrapCount === 0) {
                this.strategies.telemetry.log('warn', 'Skipping scrape: Page does not look like search results');
                this.reportComplete(); // Behave as if finished with 0 results
            }
            return;
        }

        this.state.isScraping = true;

        try {
            const products = await this.strategies.executeAll();
            this.state.scrapCount++;

            const hasNewProducts = !this.arraysEqual(products, this.state.lastResults);

            if (products.length > 0) {
                if (hasNewProducts) {
                    this.state.lastResults = products;
                    this.reportResults(products);
                }

                if (!this.state.hasCompletedInitialScrape) {
                    this.state.hasCompletedInitialScrape = true;
                    this.reportComplete();
                    this.setupLazierObserver();
                }
            } else if (this.state.scrapCount === 1) {
                console.log("⏳ No results on first try, will retry...");
                setTimeout(() => this.runScrape(), 20000);
            }

        } catch (e) {
            console.error("❌ Scraping error:", e);
            this.reportError(e.message);
        } finally {
            this.state.isScraping = false;
        }
    }

    setupLazierObserver() {
        let timer = null;
        this.observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(() => this.runScrape(), 50000); // 50s cooldown
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    arraysEqual(a, b) {
        if (a.length !== b.length) return false;
        const aUrls = new Set(a.map(p => p.url));
        const bUrls = new Set(b.map(p => p.url));
        return aUrls.size === bUrls.size && [...aUrls].every(url => bUrls.has(url));
    }

    reportResults(products) {
        const validProducts = products.filter(p => {
            if (!p || typeof p !== 'object') return false;
            if (!p.title || !p.price) return false;

            if (!p.url || typeof p.url !== 'string') {
                p.url = window.location.href;
            }

            if (!p.image || typeof p.image !== 'string') {
                p.image = 'https://via.placeholder.com/150?text=No+Image';
            }

            return true;
        });

        console.log(`📤 Sending ${validProducts.length} validated products`);

        chrome.runtime.sendMessage({
            type: "SEARCH_RESULTS",
            url: window.location.href,
            results: validProducts,
            metadata: {
                scrapCount: this.state.scrapCount,
                timestamp: Date.now()
            }
        });
    }

    reportComplete() {
        chrome.runtime.sendMessage({
            type: "SEARCH_COMPLETE",
            url: window.location.href
        });
    }

    reportError(message) {
        chrome.runtime.sendMessage({
            type: "SEARCH_ERROR",
            url: window.location.href,
            error: message
        });
    }
}

// ============================================
// INICIALIZAÇÃO
// ============================================

if (!window.hasScraperInjected) {
    window.hasScraperInjected = true;
    const orchestrator = new ScraperOrchestrator();
    orchestrator.start();
}