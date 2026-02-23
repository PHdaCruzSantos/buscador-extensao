import { useState, useEffect } from 'react';

type Product = {
    title: string;
    price: string | number;
    currency: string;
    image: string;
    url: string;
    source: string;
};

interface DebugPanelProps {
    results: Product[];
    statuses: Record<string, 'searching' | 'completed' | 'error'>;
}

export function DebugPanel({ results, statuses }: DebugPanelProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [debugMode, setDebugMode] = useState(false);
    const [errorLogs, setErrorLogs] = useState<Record<string, string>>({});

    useEffect(() => {
        chrome.storage.local.get(['debugMode', 'errorLogs'], (data) => {
            if (typeof data.debugMode === 'boolean') setDebugMode(data.debugMode);
            if (data.errorLogs) setErrorLogs(data.errorLogs as Record<string, string>);
        });

        const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
            if (area === 'local') {
                if (changes.debugMode) setDebugMode(changes.debugMode.newValue as boolean);
                if (changes.errorLogs) setErrorLogs((changes.errorLogs.newValue as Record<string, string>) || {});
            }
        };
        chrome.storage.onChanged.addListener(listener);
        return () => chrome.storage.onChanged.removeListener(listener);
    }, []);

    const toggleDebug = () => {
        const newValue = !debugMode;
        setDebugMode(newValue);
        chrome.storage.local.set({ debugMode: newValue });
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                style={{
                    position: 'fixed',
                    bottom: '10px',
                    right: '10px',
                    background: debugMode ? '#ef4444' : '#3b82f6', // Red if debug active
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '40px',
                    height: '40px',
                    cursor: 'pointer',
                    fontSize: '20px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                    zIndex: 9999
                }}
                title={debugMode ? "Debug Mode ATIVO" : "Debug Panel"}
            >
                {debugMode ? '🐞' : '🐛'}
            </button>
        );
    }

    return (
        <div
            style={{
                position: 'fixed',
                bottom: '10px',
                right: '10px',
                width: '350px',
                maxHeight: '600px',
                background: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px',
                padding: '16px',
                overflow: 'auto',
                fontSize: '12px',
                color: '#e2e8f0',
                boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
                zIndex: 9999,
                fontFamily: 'monospace'
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>
                    {debugMode ? '🐞 Debug Mode ON' : '🐛 Debug Panel'}
                </h3>
                <button
                    onClick={() => setIsOpen(false)}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        fontSize: '18px'
                    }}
                >
                    ✕
                </button>
            </div>

            <div style={{ marginBottom: '16px', padding: '8px', background: '#334155', borderRadius: '4px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
                    <input
                        type="checkbox"
                        checked={debugMode}
                        onChange={toggleDebug}
                        style={{ cursor: 'pointer' }}
                    />
                    <span style={{ fontWeight: 'bold', color: debugMode ? '#fca5a5' : '#e2e8f0' }}>
                        Manter abas abertas ao falhar
                    </span>
                </label>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px', marginLeft: '20px' }}>
                    Impede que abas com erro fechem automaticamente.
                </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 8px 0', color: '#60a5fa' }}>📊 Status</h4>
                <div style={{ background: '#0f172a', padding: '8px', borderRadius: '4px' }}>
                    {Object.entries(statuses).map(([domain, status]) => (
                        <div key={domain} style={{ marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{status === 'searching' ? '🔄' : status === 'completed' ? '✅' : '❌'}</span>
                            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{domain}</span>
                            <span style={{
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                background: status === 'searching' ? '#1e40af' : status === 'completed' ? '#15803d' : '#991b1b'
                            }}>
                                {status}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {Object.keys(errorLogs).length > 0 && (
                <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ margin: '0 0 8px 0', color: '#ef4444' }}>❌ Erros Recentes</h4>
                    <div style={{ background: '#450a0a', padding: '8px', borderRadius: '4px', maxHeight: '150px', overflow: 'auto' }}>
                        {Object.entries(errorLogs).map(([domain, error]) => (
                            <div key={domain} style={{ marginBottom: '8px', borderBottom: '1px solid #7f1d1d', paddingBottom: '4px' }}>
                                <div style={{ fontWeight: 'bold', color: '#fca5a5' }}>{domain}</div>
                                <div style={{ color: '#fee2e2', fontSize: '11px', whiteSpace: 'pre-wrap' }}>{error}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div style={{ marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 8px 0', color: '#60a5fa' }}>📦 Produtos ({results.length})</h4>
                <div style={{ background: '#0f172a', padding: '8px', borderRadius: '4px', maxHeight: '200px', overflow: 'auto' }}>
                    {results.length === 0 ? (
                        <div style={{ color: '#94a3b8' }}>Nenhum produto ainda...</div>
                    ) : (
                        results.map((p, i) => (
                            <details key={i} style={{ marginBottom: '8px', cursor: 'pointer' }}>
                                <summary style={{ color: '#60a5fa', marginBottom: '4px' }}>
                                    #{i + 1} - {p.title?.substring(0, 30) || 'Sem título'}...
                                </summary>
                                <div style={{ paddingLeft: '16px', fontSize: '11px', color: '#cbd5e1' }}>
                                    <div><strong>Source:</strong> {p.source || '❌ undefined'}</div>
                                    <div><strong>Price:</strong> {p.price || '❌ undefined'}</div>
                                    <div><strong>Currency:</strong> {p.currency || '❌ undefined'}</div>
                                    <div><strong>URL:</strong> {p.url ? '✅ Ok' : '❌ undefined'}</div>
                                    <div><strong>Image:</strong> {p.image ? '✅ Ok' : '❌ undefined'}</div>
                                    {!p.url && <div style={{ color: '#ef4444', marginTop: '4px' }}>⚠️ URL está undefined!</div>}
                                </div>
                            </details>
                        ))
                    )}
                </div>
            </div>

            <div>
                <h4 style={{ margin: '0 0 8px 0', color: '#60a5fa' }}>🔧 Ações</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button
                        onClick={() => {
                            console.log('📊 Full Debug Info:');
                            console.log('Results:', results);
                            console.log('Statuses:', statuses);
                            console.log('Errors:', errorLogs);
                            chrome.storage.local.get(null, (data) => {
                                console.log('Storage:', data);
                            });
                        }}
                        style={{
                            padding: '6px 12px',
                            background: '#3b82f6',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                        }}
                    >
                        📋 Log no Console
                    </button>

                    <button
                        onClick={() => {
                            chrome.storage.local.get(['telemetryLogs'], (data) => {
                                const logs = data.telemetryLogs || [];
                                const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `telemetry_logs_${Date.now()}.json`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                URL.revokeObjectURL(url);
                            });
                        }}
                        style={{
                            padding: '6px 12px',
                            background: '#10b981',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                        }}
                    >
                        📥 Baixar Logs (JSON)
                    </button>

                    <button
                        onClick={() => {
                            chrome.storage.local.clear(() => {
                                alert('Storage limpo! Feche e abra o popup.');
                            });
                        }}
                        style={{
                            padding: '6px 12px',
                            background: '#dc2626',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                        }}
                    >
                        🗑️ Limpar Storage
                    </button>
                </div>
            </div>
        </div>
    );
}