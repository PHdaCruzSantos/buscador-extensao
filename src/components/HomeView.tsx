import { useState } from "react";
import { SearchBar } from "./SearchBar";
import { SiteManager } from "./SiteManager";
import SettingsIcon from '@mui/icons-material/Settings';
import HistoryIcon from '@mui/icons-material/History';
import StoreIcon from '@mui/icons-material/Store';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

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
    id: string;
    query: string;
    date: number;
    results: Product[];
    sites: Site[];
};

interface HomeViewProps {
    query: string;
    setQuery: (q: string) => void;
    limit: number;
    setLimit: (l: number) => void;
    onSearch: () => void;
    sites: Site[];
    onAddSite: (url: string) => void;
    onToggleSite: (url: string) => void;
    onRemoveSite: (url: string) => void;
    searchHistory: SearchHistoryItem[];
    onViewHistory: (item: SearchHistoryItem) => void;
    onDeleteHistory: (id: string) => void;
}

export function HomeView({
    query,
    setQuery,
    limit,
    setLimit,
    onSearch,
    sites,
    onAddSite,
    onToggleSite,
    onRemoveSite,
    searchHistory,
    onViewHistory,
    onDeleteHistory
}: HomeViewProps) {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [hoveredHistory, setHoveredHistory] = useState<string | null>(null);

    const activeSites = sites.filter(s => s.enabled);

    return (
        <div style={{
            width: '100%',
            minHeight: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '32px 24px',
            boxSizing: 'border-box',
            background: 'var(--color-bg)',
            color: 'var(--color-text)',
            position: 'relative',
        }}>
            {/* Animated background gradient */}
            <div style={{
                position: 'absolute',
                top: '-50%',
                left: '-50%',
                width: '200%',
                height: '200%',
                background: 'radial-gradient(circle at 30% 50%, rgba(59, 130, 246, 0.08) 0%, transparent 50%)',
                animation: 'float 20s ease-in-out infinite',
                pointerEvents: 'none',
            }} />

            {/* Main Content */}
            <div style={{
                width: '100%',
                maxWidth: '680px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                position: 'relative',
                zIndex: 1,
            }}>
                {/* Hero Section */}
                <div className="fade-in-up" style={{
                    marginBottom: '48px',
                    textAlign: 'center',
                }}>
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '16px',
                    }}>
                        <div style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: 'var(--radius-lg)',
                            background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: 'var(--shadow-glow)',
                            animation: 'pulse 2s ease-in-out infinite',
                        }}>
                            <TrendingUpIcon sx={{ fontSize: 28, color: 'white' }} />
                        </div>
                        <h1 style={{
                            fontSize: '42px',
                            fontWeight: 800,
                            margin: 0,
                            background: 'linear-gradient(135deg, var(--color-primary-light), var(--color-primary))',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            letterSpacing: '-1.5px',
                        }}>
                            MP Buscador
                        </h1>
                    </div>
                    <p style={{
                        margin: 0,
                        color: 'var(--color-text-secondary)',
                        fontSize: '17px',
                        fontWeight: 500,
                        letterSpacing: '0.2px',
                    }}>
                        Compare preços e encontre as melhores ofertas
                    </p>
                </div>

                {/* Search Section */}
                <div className="fade-in-up" style={{
                    width: '100%',
                    marginBottom: '24px',
                    animationDelay: '0.1s',
                }}>
                    <div style={{
                        display: 'flex',
                        gap: '12px',
                        justifyContent: 'center',
                        alignItems: 'stretch',
                        marginBottom: '16px',
                    }}>
                        <div style={{ flex: 1 }}>
                            <SearchBar
                                value={query}
                                onChange={setQuery}
                                onSearch={onSearch}
                                onToggleSettings={() => { }}
                                status={undefined}
                                isLoading={false}
                            />
                        </div>

                        {/* Limit Selector - Redesigned */}
                        <div className="glass-panel" style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 'var(--radius-xl)',
                            background: 'rgba(30, 41, 59, 0.4)',
                            height: '70px',
                            padding: '0 16px',
                            minWidth: '90px',
                            boxShadow: 'var(--shadow-md)',
                            border: '2px solid transparent',
                            transition: 'all var(--transition-base)',
                            cursor: 'pointer',
                            position: 'relative',
                        }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-primary)';
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'transparent';
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                            }}
                        >
                            <span style={{
                                fontSize: '11px',
                                color: 'var(--color-text-muted)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                fontWeight: 600,
                                marginBottom: '2px',
                            }}>
                                Limite
                            </span>
                            <select
                                value={limit}
                                onChange={(e) => setLimit(Number(e.target.value))}
                                style={{
                                    appearance: 'none',
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'var(--color-primary-light)',
                                    fontSize: '20px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    width: '100%',
                                    outline: 'none',
                                    textAlign: 'center',
                                    padding: 0,
                                }}
                            >
                                <option value={5} style={{ color: '#000', border: 'none', borderRadius: 'var(--radius-xl)', background: 'rgba(171, 189, 219, 0.4)' }}>5</option>
                                <option value={10} style={{ color: '#000', border: 'none', borderRadius: 'var(--radius-xl)', background: 'rgba(171, 189, 219, 0.4)' }}>10</option>
                                <option value={15} style={{ color: '#000', border: 'none', borderRadius: 'var(--radius-xl)', background: 'rgba(171, 189, 219, 0.4)' }}>15</option>
                            </select>
                            <div style={{
                                position: 'absolute',
                                bottom: '8px',
                                pointerEvents: 'none',
                                width: '0',
                                height: '0',
                                borderLeft: '4px solid transparent',
                                borderRight: '4px solid transparent',
                                borderTop: '4px solid var(--color-text-muted)',
                            }} />
                        </div>
                    </div>

                    {/* Settings Button */}
                    <div style={{
                        width: '100%',
                        display: 'flex',
                        justifyContent: 'center',
                    }}>
                        <button
                            onClick={() => setIsSettingsOpen(true)}
                            className="hover-lift"
                            style={{
                                background: 'var(--color-bg-elevated)',
                                border: '2px solid var(--color-border)',
                                color: 'var(--color-text)',
                                padding: '12px 24px',
                                borderRadius: 'var(--radius-full)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                fontSize: '14px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                transition: 'all var(--transition-base)',
                                boxShadow: 'var(--shadow-md)',
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-primary)';
                                e.currentTarget.style.color = 'var(--color-primary)';
                                e.currentTarget.style.background = 'var(--color-primary-bg)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-border)';
                                e.currentTarget.style.color = 'var(--color-text)';
                                e.currentTarget.style.background = 'var(--color-bg-elevated)';
                            }}
                        >
                            <SettingsIcon fontSize="small" />
                            Gerenciar Sites
                        </button>
                    </div>
                </div>

                {/* Active Sites Section */}
                <div className="fade-in-up" style={{
                    width: '100%',
                    marginBottom: '40px',
                    animationDelay: '0.2s',
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '16px',
                        justifyContent: 'center',
                    }}>
                        <StoreIcon sx={{
                            fontSize: 16,
                            color: 'var(--color-text-muted)'
                        }} />
                        <h3 style={{
                            fontSize: '13px',
                            color: 'var(--color-text-muted)',
                            margin: 0,
                            textTransform: 'uppercase',
                            letterSpacing: '0.8px',
                            fontWeight: 700,
                        }}>
                            {activeSites.length} {activeSites.length === 1 ? 'Site Ativa' : 'Site Ativos'}
                        </h3>
                    </div>

                    <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        justifyContent: 'center',
                    }}>
                        {activeSites.map((s, idx) => (
                            <span
                                key={s.url}
                                className="stagger-item glass-panel"
                                style={{
                                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(30, 41, 59, 0.6))',
                                    border: '1px solid var(--color-border)',
                                    padding: '8px 16px',
                                    borderRadius: 'var(--radius-full)',
                                    fontSize: '13px',
                                    color: 'var(--color-text)',
                                    boxShadow: 'var(--shadow-sm)',
                                    fontWeight: 600,
                                    transition: 'all var(--transition-base)',
                                    cursor: 'default',
                                    animationDelay: `${idx * 0.05}s`,
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--color-primary)';
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                    e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--color-border)';
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                }}
                            >
                                {new URL(s.url).hostname.replace('www.', '')}
                            </span>
                        ))}
                        {activeSites.length === 0 && (
                            <div className="glass-panel" style={{
                                padding: '16px 24px',
                                borderRadius: 'var(--radius-lg)',
                                textAlign: 'center',
                                border: '2px dashed var(--color-border)',
                            }}>
                                <span style={{
                                    fontSize: '14px',
                                    color: 'var(--color-text-secondary)',
                                }}>
                                    Nenhum site selecionado
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* History Section */}
                {searchHistory.length > 0 && (
                    <div className="fade-in-up" style={{
                        width: '100%',
                        animationDelay: '0.3s',
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '16px',
                            justifyContent: 'center',
                        }}>
                            <HistoryIcon sx={{
                                fontSize: 16,
                                color: 'var(--color-text-muted)'
                            }} />
                            <h3 style={{
                                fontSize: '13px',
                                color: 'var(--color-text-muted)',
                                margin: 0,
                                textTransform: 'uppercase',
                                letterSpacing: '0.8px',
                                fontWeight: 700,
                            }}>
                                Buscas Recentes
                            </h3>
                        </div>

                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                        }}>
                            {searchHistory.slice(0, 5).map((item, idx) => (
                                <div
                                    key={item.id}
                                    className="glass-panel stagger-item"
                                    style={{
                                        background: hoveredHistory === item.id
                                            ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.15), rgba(30, 41, 59, 0.8))'
                                            : 'rgba(30, 41, 59, 0.6)',
                                        border: hoveredHistory === item.id
                                            ? '2px solid var(--color-primary)'
                                            : '2px solid var(--color-border)',
                                        borderRadius: 'var(--radius-xl)',
                                        padding: '16px 20px',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        boxShadow: hoveredHistory === item.id
                                            ? 'var(--shadow-lg)'
                                            : 'var(--shadow-md)',
                                        transition: 'all var(--transition-base)',
                                        cursor: 'pointer',
                                        animationDelay: `${idx * 0.05}s`,
                                    }}
                                    onClick={() => onViewHistory(item)}
                                    onMouseEnter={() => setHoveredHistory(item.id)}
                                    onMouseLeave={() => setHoveredHistory(null)}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{
                                            fontSize: '16px',
                                            fontWeight: 700,
                                            color: 'var(--color-text)',
                                            marginBottom: '4px',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}>
                                            {item.query}
                                        </div>
                                        <div style={{
                                            fontSize: '12px',
                                            color: 'var(--color-text-secondary)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            fontWeight: 500,
                                        }}>
                                            <span>{new Date(item.date).toLocaleDateString('pt-BR')}</span>
                                            <span>•</span>
                                            <span style={{
                                                color: hoveredHistory === item.id
                                                    ? 'var(--color-primary-light)'
                                                    : 'var(--color-text-secondary)',
                                                fontWeight: 600,
                                            }}>
                                                {item.results.length} produtos
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteHistory(item.id);
                                        }}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: 'var(--color-text-muted)',
                                            cursor: 'pointer',
                                            padding: '8px',
                                            lineHeight: 1,
                                            marginLeft: '12px',
                                            borderRadius: 'var(--radius-lg)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            transition: 'all var(--transition-fast)',
                                        }}
                                        title="Remover"
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = 'var(--color-error-bg)';
                                            e.currentTarget.style.color = 'var(--color-error)';
                                            e.currentTarget.style.transform = 'scale(1.1)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = 'transparent';
                                            e.currentTarget.style.color = 'var(--color-text-muted)';
                                            e.currentTarget.style.transform = 'scale(1)';
                                        }}
                                    >
                                        <DeleteOutlineIcon sx={{ fontSize: 20 }} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Settings Overlay */}
            {isSettingsOpen && (
                <SiteManager
                    sites={sites}
                    onToggle={onToggleSite}
                    onAdd={onAddSite}
                    onRemove={onRemoveSite}
                    onClose={() => setIsSettingsOpen(false)}
                />
            )}
        </div>
    );
}