import { useEffect, useState, useMemo } from "react";
import { HomeView } from "./components/HomeView";
import { ResultsView } from "./components/ResultsView";

type Site = {
    url: string;
    enabled: boolean;
};

type Product = {
    title: string;
    price: string | number;
    currency: string;
    image: string;
    url: string;
    source: string;
};

type SearchHistoryItem = {
    id: string; // unique ID
    query: string;
    date: number;
    results: Product[];
    sites: Site[];
};

export default function App() {
    const [query, setQuery] = useState("");
    const [limit, setLimit] = useState(5); // Default limit
    const [sites, setSites] = useState<Site[]>([]);
    const [results, setResults] = useState<Product[]>([]);
    const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);

    const [view, setView] = useState<'home' | 'results'>('home');
    const [statuses, setStatuses] = useState<Record<string, 'searching' | 'completed' | 'error'>>({});
    const [isSearching, setIsSearching] = useState(false); // Track if a search is actively running
    const [activeSearchQuery, setActiveSearchQuery] = useState(""); // Track the query that is currently running

    useEffect(() => {
        chrome.storage.sync.get(["query", "sites", "limit"], (items) => {
            const data = items as { query?: string; sites?: Site[]; limit?: number };
            if (data.query) setQuery(data.query);
            if (data.limit) setLimit(data.limit);
            if (data.sites) setSites(data.sites);
            else {
                setSites([]);
            }
        });

        // Local storage for heavy data (results, history)
        chrome.storage.local.get(['searchResults', 'isSearching', 'searchStatuses', 'searchHistory', 'activeSearchQuery'], (items) => {
            const data = items as {
                searchResults?: Product[];
                isSearching?: boolean;
                searchStatuses?: Record<string, 'searching' | 'completed' | 'error'>;
                searchHistory?: SearchHistoryItem[];
                activeSearchQuery?: string;
            };

            if (data.searchResults) setResults(data.searchResults);
            if (data.searchStatuses) setStatuses(data.searchStatuses);
            if (data.isSearching) setIsSearching(data.isSearching);
            if (data.searchHistory) setSearchHistory(data.searchHistory);
            if (data.activeSearchQuery) setActiveSearchQuery(data.activeSearchQuery);
        });

        const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
            if (area === 'local') {
                if (changes.searchResults) setResults((changes.searchResults.newValue as Product[]) || []);
                if (changes.searchStatuses) setStatuses((changes.searchStatuses.newValue as Record<string, 'searching' | 'completed' | 'error'>) || {});
                if (changes.searchHistory) setSearchHistory((changes.searchHistory.newValue as SearchHistoryItem[]) || []);
            }
        };
        chrome.storage.onChanged.addListener(listener);
        return () => chrome.storage.onChanged.removeListener(listener);
    }, []);

    useEffect(() => {
        chrome.storage.sync.set({ query, sites, limit });
    }, [query, sites, limit]);

    useEffect(() => {
        const allFinished = Object.values(statuses).length > 0 && Object.values(statuses).every(s => s !== 'searching');

        if (allFinished && results.length > 0 && isSearching) {
            const finalQueryToSave = activeSearchQuery || query;
            const newItem: SearchHistoryItem = {
                id: Date.now().toString(),
                query: finalQueryToSave,
                date: Date.now(),
                results: results,
                sites: sites.filter(s => s.enabled)
            };
            setSearchHistory(prev => {
                const filtered = prev.filter(item => item.query.toLowerCase() !== finalQueryToSave.toLowerCase());
                const updated = [newItem, ...filtered].slice(0, 10);
                chrome.storage.local.set({ searchHistory: updated });
                return updated;
            });

            setIsSearching(false); // Reset searching flag
            chrome.storage.local.set({ isSearching: false });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [statuses, results]); // Depend on statuses to detect completion

    function handleSearch(term?: string) {
        const q = term || query;
        if (!q.trim()) return;

        setResults([]);
        setIsSearching(true);
        setActiveSearchQuery(q); // Lock the query for history saving
        chrome.storage.local.set({ isSearching: true, activeSearchQuery: q });

        const initialStatuses: Record<string, 'searching'> = {};
        sites.filter(s => s.enabled).forEach(s => {
            const domain = new URL(s.url).hostname;
            initialStatuses[domain] = 'searching';
        });
        setStatuses(initialStatuses);
        setView('results');

        chrome.runtime.sendMessage({
            type: "SEARCH_START",
            query: q,
            limit: limit, // Pass limit to execution (though purely visual slicing happens below too)
            sites: sites.filter(s => s.enabled)
        });
    }

    function handleViewHistory(item: SearchHistoryItem) {
        setQuery(item.query);
        setResults(item.results);
        setStatuses({}); // Clear statuses as this is a preserved view
        setIsSearching(false);
        setView('results');
    }

    function deleteHistoryItem(id: string) {
        const updated = searchHistory.filter(item => item.id !== id);
        setSearchHistory(updated);
        chrome.storage.local.set({ searchHistory: updated });
    }

    function addSite(url: string) {
        if (!url.startsWith("http")) return alert("URL inválida");
        setSites(prev => [...prev, { url, enabled: true }]);
    }

    function toggleSite(url: string) {
        setSites(prev => prev.map(s => s.url === url ? { ...s, enabled: !s.enabled } : s));
    }

    function removeSite(url: string) {
        setSites(prev => prev.filter(s => s.url !== url));
    }

    const groupedResults = useMemo(() => {
        const groups: Record<string, Product[]> = {};

        results.forEach(p => {
            if (!p || typeof p !== 'object') {
                console.warn('Invalid product:', p);
                return;
            }

            if (!p.url || typeof p.url !== 'string') {
                const fallbackDomain = p.source || 'Desconhecido';
                if (!groups[fallbackDomain]) groups[fallbackDomain] = [];
                groups[fallbackDomain].push({
                    ...p,
                    url: window.location.href // URL temporária para evitar erros
                });
                return;
            }

            try {
                const domain = new URL(p.url).hostname;
                if (!groups[domain]) groups[domain] = [];
                groups[domain].push(p);
            } catch (e) {
                console.warn('Invalid URL in product:', p.url, e);
                const fallbackDomain = p.source || 'Outros';
                if (!groups[fallbackDomain]) groups[fallbackDomain] = [];
                groups[fallbackDomain].push(p);
            }
        });

        Object.keys(groups).forEach(key => {
            groups[key] = groups[key].slice(0, limit);
        });

        return groups;
    }, [results, limit]);

    return (
        <div style={{ width: '100%' }}>
            {view === 'home' ? (
                <HomeView
                    query={query}
                    setQuery={setQuery}
                    limit={limit}
                    setLimit={setLimit}
                    onSearch={() => handleSearch()}
                    sites={sites}
                    onAddSite={addSite}
                    onToggleSite={toggleSite}
                    onRemoveSite={removeSite}
                    searchHistory={searchHistory}
                    onViewHistory={handleViewHistory}
                    onDeleteHistory={deleteHistoryItem}
                />
            ) : (
                <>
                    <ResultsView
                        results={groupedResults}
                        onBack={() => setView('home')}
                        query={query}
                        statuses={statuses}
                        isSearching={isSearching}
                    />
                    {/* Painel de Debug - só aparece na ResultsView
                    <DebugPanel results={results} statuses={statuses} />
                    */}
                </>
            )}
        </div>
    );
}