import React, { useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';

interface SearchBarProps {
    value: string;
    onChange: (val: string) => void;
    onSearch: () => void;
    onToggleSettings: () => void;
    status?: string;
    isLoading?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
    value, onChange, onSearch, status, isLoading
}) => {
    const [isFocused, setIsFocused] = useState(false);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') onSearch();
    };

    return (
        <div style={{ width: '100%' }}>
            <div
                className="glass-panel"
                style={{
                    position: 'relative', // Ensure container is relative for absolute button
                    borderRadius: 'var(--radius-xl)',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '12px',
                    background: isFocused
                        ? 'rgba(30, 41, 59, 0.6)'
                        : 'rgba(30, 41, 59, 0.4)',
                    border: isFocused
                        ? '2px solid var(--color-primary)'
                        : '2px solid transparent',
                    boxShadow: isFocused
                        ? 'var(--shadow-lg)'
                        : 'var(--shadow-md)',
                    transition: 'all var(--transition-base)',
                }}
            >
                <div
                    onClick={onSearch}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '40px',
                        height: '40px',
                        borderRadius: 'var(--radius-lg)',
                        background: isFocused
                            ? 'var(--color-primary-bg)'
                            : 'transparent',
                        transition: 'all var(--transition-base)',
                        cursor: 'pointer',
                    }}>
                    <SearchIcon sx={{
                        color: isFocused
                            ? 'var(--color-primary)'
                            : 'var(--color-text-secondary)',
                        fontSize: '24px',
                        transition: 'color var(--transition-base)'
                    }} />
                </div>

                <input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    autoFocus
                    placeholder="Buscar produtos em várias lojas..."
                    style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--color-text)',
                        fontSize: '16px',
                        flex: 1,
                        outline: 'none',
                        padding: '8px 40px 4px 0', // Added right padding for button
                        fontWeight: 500,
                    }}
                />

                {value && (
                    <button
                        onClick={() => onChange('')}
                        style={{
                            position: 'absolute', // Absolute positioning
                            right: '14px', // Align with container padding
                            background: 'var(--color-bg-surface)',
                            border: 'none',
                            color: 'var(--color-text-secondary)',
                            cursor: 'pointer',
                            padding: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 'var(--radius-lg)',
                            transition: 'all var(--transition-fast)',
                            width: '32px',
                            height: '32px',
                        }}
                        title="Limpar busca"
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--color-error-bg)';
                            e.currentTarget.style.color = 'var(--color-error)';
                            e.currentTarget.style.transform = 'scale(1.1)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'var(--color-bg-surface)';
                            e.currentTarget.style.color = 'var(--color-text-secondary)';
                            e.currentTarget.style.transform = 'scale(1)';
                        }}
                    >
                        <CloseIcon sx={{ fontSize: '20px' }} />
                    </button>
                )}
            </div>

            {/* Status / Loading Bar */}
            <div style={{
                marginTop: '12px',
                minHeight: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                {status && !isLoading && (
                    <span
                        className="fade-in"
                        style={{
                            fontSize: '13px',
                            color: 'var(--color-text-secondary)',
                            fontWeight: 500,
                        }}
                    >
                        {status}
                    </span>
                )}

                {isLoading && (
                    <div style={{
                        width: '100%',
                        height: '3px',
                        borderRadius: 'var(--radius-full)',
                        overflow: 'hidden',
                        background: 'rgba(59, 130, 246, 0.2)',
                        position: 'relative',
                    }}>
                        <div style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            height: '100%',
                            width: '40%',
                            background: 'linear-gradient(90deg, var(--color-primary-light), var(--color-primary), var(--color-primary-light))',
                            animation: 'loading 1.5s infinite ease-in-out',
                            borderRadius: 'var(--radius-full)',
                        }} />
                    </div>
                )}
            </div>

            <style>{`
                @keyframes loading {
                    0% { 
                        transform: translateX(-100%);
                    }
                    100% { 
                        transform: translateX(350%);
                    }
                }
            `}</style>
        </div>
    );
};