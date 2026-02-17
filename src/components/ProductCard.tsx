import React from 'react';

interface Product {
    title: string;
    price: string | number;
    currency: string;
    image: string;
    url: string;
    source: string;
}

interface ProductCardProps {
    product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
    // Basic price formatting
    const rawPrice = product.price ? String(product.price) : '';
    const priceFormatted = rawPrice.includes('R$')
        ? rawPrice
        : `R$ ${rawPrice}`;

    return (
        <a href={product.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
            <div className="glass-panel" style={{
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                transition: 'all 0.2s ease-in-out',
                cursor: 'pointer',
                position: 'relative',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)'
            }}>
                {/* Image Container - White background always for product visibility */}
                <div style={{
                    width: '100%',
                    aspectRatio: '1',
                    background: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '8px', /* Reduced padding */
                    position: 'relative',
                    borderBottom: '1px solid var(--color-border)'
                }}>
                    <img
                        src={product.image}
                        alt={product.title}
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        loading="lazy"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                </div>

                {/* Content */}
                <div style={{
                    padding: '12px', /* Reduced padding */
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    justifyContent: 'space-between',
                    gap: '8px'
                }}>
                    <div style={{
                        fontSize: '13px',
                        color: 'var(--color-text)',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        lineHeight: '1.4',
                        fontWeight: '500'
                    }} title={product.title}>
                        {product.title}
                    </div>

                    <div style={{ marginTop: 'auto' }}>
                        <div style={{
                            fontSize: '16px',
                            fontWeight: '700',
                            color: 'var(--color-success)',
                            letterSpacing: '-0.5px',
                            marginBottom: '6px'
                        }}>
                            {priceFormatted}
                        </div>

                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <span style={{
                                fontSize: '10px',
                                color: '#94A3B8', // Specific slate color for better contrast on dark
                                fontWeight: 500,
                                textTransform: 'uppercase'
                            }}>
                                {product.source || 'Loja'}
                            </span>

                            <span style={{
                                fontSize: '11px',
                                color: 'var(--color-primary)',
                                fontWeight: 600
                            }}>
                                Ver &rarr;
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                .glass-panel:hover {
                    transform: translateY(-4px);
                    box-shadow: var(--shadow-lg) !important;
                    border-color: var(--color-primary) !important;
                    background: var(--color-bg-surface) !important;
                }
            `}</style>
        </a>
    );
};
