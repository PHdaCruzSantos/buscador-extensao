import React, { useState } from 'react';
import { IconButton, Switch } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';

interface Site {
    url: string;
    enabled: boolean;
}

interface SiteManagerProps {
    sites: Site[];
    onToggle: (url: string) => void;
    onAdd: (url: string) => void;
    onRemove: (url: string) => void;
    onClose: () => void;
}

export const SiteManager: React.FC<SiteManagerProps> = ({ sites, onToggle, onAdd, onRemove, onClose }) => {
    const [newUrl, setNewUrl] = useState('');

    const handleAdd = () => {
        if (newUrl) {
            onAdd(newUrl);
            setNewUrl('');
        }
    };

    return (
        <div style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'var(--color-bg)',
            zIndex: 20,
            display: 'flex',
            flexDirection: 'column',
            animation: 'slideUp 0.3s ease'
        }}>
            {/* Header */}
            <div className="fade-in-up" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700, letterSpacing: '-0.5px' }}>Gerenciar Sites</h2>
                <IconButton onClick={onClose} sx={{ color: 'var(--color-text-secondary)', '&:hover': { background: 'rgba(255,255,255,0.1)' } }}>
                    <CloseIcon />
                </IconButton>
            </div>

            {/* Add Site Section - Moved Top & Styled like SearchBar */}
            <div className="fade-in-up" style={{ padding: '0 24px 16px 24px', animationDelay: '0.1s' }}>
                <div className="glass-panel" style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '8px 8px 8px 16px',
                    borderRadius: 'var(--radius-xl)',
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid var(--color-border)',
                    boxShadow: 'var(--shadow-sm)',
                    transition: 'all var(--transition-base)'
                }}
                    onFocus={(e) => {
                        e.currentTarget.style.borderColor = 'var(--color-primary)';
                        e.currentTarget.style.background = 'rgba(30, 41, 59, 0.6)';
                        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                    }}
                    onBlur={(e) => {
                        e.currentTarget.style.borderColor = 'var(--color-border)';
                        e.currentTarget.style.background = 'rgba(30, 41, 59, 0.4)';
                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                    }}
                >
                    <input
                        type="text"
                        value={newUrl}
                        onChange={(e) => setNewUrl(e.target.value)}
                        placeholder="Adicionar novo site (ex: amazon.com.br)"
                        style={{
                            flex: 1,
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--color-text)',
                            fontSize: '15px',
                            fontWeight: 500,
                            outline: 'none',
                            padding: '4px 0'
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                    />
                    <button
                        onClick={handleAdd}
                        disabled={!newUrl.trim()}
                        style={{
                            background: newUrl.trim() ? 'var(--color-primary)' : 'var(--color-bg-surface)',
                            color: newUrl.trim() ? '#fff' : 'var(--color-text-muted)',
                            border: 'none',
                            borderRadius: 'var(--radius-lg)',
                            padding: '8px',
                            minWidth: '40px',
                            height: '40px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: newUrl.trim() ? 'pointer' : 'not-allowed',
                            transition: 'all var(--transition-fast)',
                            boxShadow: newUrl.trim() ? 'var(--shadow-md)' : 'none'
                        }}
                    >
                        <AddIcon fontSize="small" />
                    </button>
                </div>
            </div>

            {/* List */}
            <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '0 24px 24px 24px' }}>
                <h3 className="fade-in-up" style={{
                    fontSize: '13px',
                    color: 'var(--color-text-muted)',
                    margin: '0 0 12px 0',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.8px',
                    animationDelay: '0.2s'
                }}>
                    Sites Disponíveis
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {sites.map((site, index) => (
                        <div key={site.url} className='glass-panel stagger-item' style={{
                            padding: '16px',
                            borderRadius: 'var(--radius-lg)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: 'rgba(30, 41, 59, 0.3)',
                            border: '1px solid var(--color-border)',
                            transition: 'all var(--transition-base)',
                            animationDelay: `${0.2 + (index * 0.05)}s`
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                                <div style={{
                                    width: '32px', height: '32px', borderRadius: '50%',
                                    background: site.enabled ? 'rgba(34, 197, 94, 0.1)' : 'rgba(255,255,255,0.05)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: site.enabled ? 'var(--color-success)' : 'var(--color-text-muted)',
                                    fontSize: '12px', fontWeight: 700
                                }}>
                                    {site.url.replace('https://', '').replace('www.', '').charAt(0).toUpperCase()}
                                </div>
                                <span style={{
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    color: site.enabled ? 'var(--color-text)' : 'var(--color-text-secondary)'
                                }}>
                                    {site.url.replace('https://', '').replace('www.', '')}
                                </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Switch
                                    checked={site.enabled}
                                    onChange={() => onToggle(site.url)}
                                    size="small"
                                    sx={{
                                        '& .MuiSwitch-switchBase.Mui-checked': {
                                            color: 'var(--color-primary)',
                                            '& + .MuiSwitch-track': { backgroundColor: 'var(--color-primary) !important', opacity: 0.5 }
                                        },
                                        '& .MuiSwitch-track': { backgroundColor: 'var(--color-text-secondary) !important' }
                                    }}
                                />
                                <IconButton
                                    size="small"
                                    onClick={() => onRemove(site.url)}
                                    sx={{
                                        color: 'var(--color-text-muted)',
                                        '&:hover': { color: 'var(--color-error)', background: 'var(--color-error-bg)' }
                                    }}
                                >
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <style>{`
                @keyframes slideUp {
                    from { transform: translateY(100%); }
                    to { transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};
