import React from 'react';
import { ProductCard } from './ProductCard';

interface Product {
    title: string;
    price: string | number;
    currency: string;
    image: string;
    url: string;
    source: string;
}

interface ResultGroupProps {
    domain: string;
    products: Product[];
}

export const ResultGroup: React.FC<ResultGroupProps> = ({ domain, products }) => {
    // Clean domain for display
    const displayName = domain
        .replace('www.', '')
        .replace('.com', '')
        .replace('.br', '')
        .split('.')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

    return (
        <div style={{ marginBottom: '32px' }}>
            {/* Section Header - Distinct & Clear */}
            <div style={{
                padding: '12px 16px',
                marginBottom: '16px',
                background: 'var(--color-bg-elevated)',
                borderLeft: '4px solid var(--color-primary)',
                borderRadius: 'var(--radius-md) var(--radius-md)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: 'var(--shadow-sm)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{
                        margin: 0,
                        fontSize: '15px',
                        fontWeight: '700',
                        color: 'var(--color-text)',
                        textTransform: 'capitalize'
                    }}>
                        {displayName}
                    </h3>
                </div>
                <span style={{
                    fontSize: '12px',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg)',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    border: '1px solid var(--color-border)'
                }}>
                    {products.length} itens
                </span>
            </div>

            <div className="products-grid">
                {products.map((p, i) => (
                    // @ts-ignore
                    <ProductCard key={i} product={p} />
                ))}
            </div>
        </div>
    );
};
