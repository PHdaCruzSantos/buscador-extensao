import { ResultGroup } from "./ResultGroup";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Product = {
    title: string;
    price: string | number; // Updated to allow numbers
    currency: string;
    image: string;
    url: string;
    source: string;
};

interface ResultsViewProps {
    results: Record<string, Product[]>;
    onBack: () => void;
    query: string;
    statuses: Record<string, 'searching' | 'completed' | 'error'>;
}

export function ResultsView({ results, onBack, query, statuses }: ResultsViewProps) {
    const hasResults = Object.keys(results).length > 0;

    const exportToCSV = () => {
        // Add BOM for correct Excel encoding
        const BOM = '\uFEFF';
        const headers = ["Título", "Preço", "Loja", "Link"];
        const rows = [headers];

        Object.values(results).flat().forEach(p => {
            rows.push([
                `"${p.title.replace(/"/g, '""')}"`, // Escape quotes
                `"${p.price}"`,
                `"${p.source || (p.url ? new URL(p.url).hostname : 'N/A')}"`,
                `"${p.url}"`
            ]);
        });

        // Use semicolon for Brazilian Excel compatibility
        const csvContent = BOM + rows.map(e => e.join(";")).join("\r\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `busca_mp_${query.replace(/\s+/g, '_')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const convertImageToBase64 = (url: string): Promise<string | null> => {
        return new Promise((resolve) => {
            if (!url) return resolve(null);

            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.src = url;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return resolve(null);
                ctx.drawImage(img, 0, 0);
                try {
                    const dataURL = canvas.toDataURL('image/jpeg');
                    resolve(dataURL);
                } catch (e) {
                    console.warn('Failed to convert image to base64', e);
                    resolve(null);
                }
            };
            img.onerror = () => {
                resolve(null);
            };
        });
    };

    const exportToPDF = async () => {
        const doc = new jsPDF();

        doc.setFontSize(18);
        doc.text(`Relatório de Busca: ${query}`, 14, 20);

        doc.setFontSize(10);
        doc.text(`Gerado em: ${new Date().toLocaleString()}`, 14, 28);

        let finalY = 35; // Starting Y position

        const domains = Object.entries(results);

        for (const [domain, prods] of domains) {
            // Add Section Header
            if (finalY > 270) {
                doc.addPage();
                finalY = 20;
            }

            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0); // Black
            doc.text(domain.replace('www.', ''), 14, finalY);
            finalY += 5;

            // Pre-process rows with images
            const tableRows: { image: string | null; title: string; price: string; link: string }[] = [];
            for (const p of prods) {
                const base64Img = await convertImageToBase64(p.image);

                // Format price
                let formattedPrice = p.price.toString();
                if (!formattedPrice.includes('R$') && !formattedPrice.includes('$')) {
                    formattedPrice = `R$ ${formattedPrice}`;
                }

                tableRows.push({
                    image: base64Img,
                    title: p.title.substring(0, 50) + (p.title.length > 50 ? '...' : ''),
                    price: formattedPrice,
                    link: p.url
                });
            }

            const bodyData = tableRows.map(row => [
                '', // Placeholder for image
                row.title,
                row.price,
                'Link' // Text for link
            ]);

            autoTable(doc, {
                head: [['Img', 'Produto', 'Preço', 'Link']],
                body: bodyData,
                startY: finalY,
                theme: 'grid',
                headStyles: { fillColor: [41, 128, 185] }, // Blue header
                styles: { fontSize: 8, minCellHeight: 15, valign: 'middle' },
                columnStyles: {
                    0: { cellWidth: 20 }, // Image
                    1: { cellWidth: 100 }, // Title
                    2: { cellWidth: 30 }, // Price
                    3: { cellWidth: 20, textColor: [0, 0, 255] } // Link
                },
                didDrawCell: (data) => {
                    if (data.section === 'body') {
                        const rowIndex = data.row.index;
                        const originalRow = tableRows[rowIndex];

                        if (!originalRow) return;

                        // Draw Image
                        if (data.column.index === 0 && originalRow.image) {
                            doc.addImage(originalRow.image, 'JPEG', data.cell.x + 2, data.cell.y + 2, 16, 16);
                        }

                        // Make Title Link (Optional, but user asked for link)
                        if (data.column.index === 3) {
                            doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url: originalRow.link });
                        }
                    }
                },
                didDrawPage: (data) => {
                    // @ts-ignore
                    finalY = data.cursor.y + 15;
                }
            });
        }

        doc.save(`relatorio_${query.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--color-bg)',
            color: 'var(--color-text)'
        }}>
            {/* Header */}
            <div style={{
                padding: '16px',
                borderBottom: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                background: 'var(--color-bg-elevated)',
                boxShadow: 'var(--shadow-sm)',
                position: 'sticky',
                top: 0,
                zIndex: 20
            }}>
                <button
                    onClick={onBack}
                    className="btn-icon"
                    title="Voltar"
                    style={{
                        fontSize: '18px',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--color-text)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        // padding: '8px',
                        borderRadius: '50%'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-bg)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                    ←
                </button>
                <div style={{ flex: 1 }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: 'var(--color-text)' }}>Resultados</h2>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                        Buscando por <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>"{query}"</span>
                    </p>
                </div>


            </div>

            {/* Status Bar - Improved Clarity */}
            {/* Export Area */}
            {hasResults && (
                <div style={{
                    padding: '12px 16px',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-overlay)',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                }}>
                    <span style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--color-text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        Exportar dados da busca
                    </span>

                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            onClick={exportToCSV}
                            title="Exportar CSV"
                            style={{
                                background: 'var(--color-bg-surface)',
                                border: '1px solid var(--color-border)',
                                color: 'var(--color-text)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '6px 12px',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: 'var(--shadow-sm)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-primary)';
                                e.currentTarget.style.color = 'var(--color-primary)';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-border)';
                                e.currentTarget.style.color = 'var(--color-text)';
                                e.currentTarget.style.transform = 'translateY(0)';
                            }}
                        >
                            <span style={{ fontSize: '16px' }}>📄</span> CSV
                        </button>
                        <button
                            onClick={exportToPDF}
                            title="Exportar PDF"
                            style={{
                                background: 'var(--color-bg-surface)',
                                border: '1px solid var(--color-border)',
                                color: 'var(--color-text)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '6px 12px',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: 'var(--shadow-sm)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-error)'; // PDF usually red/error color theme
                                e.currentTarget.style.color = 'var(--color-error)';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'var(--color-border)';
                                e.currentTarget.style.color = 'var(--color-text)';
                                e.currentTarget.style.transform = 'translateY(0)';
                            }}
                        >
                            <span style={{ fontSize: '16px' }}>📑</span> PDF
                        </button>
                    </div>
                </div>
            )}

            {/* Results List */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px',
                scrollBehavior: 'smooth',
                background: 'var(--color-bg)'
            }}>
                {!hasResults && Object.values(statuses).every(s => s !== 'searching') && (
                    <div style={{
                        textAlign: 'center',
                        padding: '60px 20px',
                        color: 'var(--color-text-secondary)',
                        background: 'var(--color-bg-elevated)',
                        borderRadius: 'var(--radius-lg)',
                        margin: '20px',
                        border: '1px solid var(--color-border)',
                        boxShadow: 'var(--shadow-sm)'
                    }}>
                        <div style={{ fontSize: '48px', marginBottom: '16px' }}>😕</div>
                        <h3 style={{ margin: '0 0 8px 0', color: 'var(--color-text)' }}>Nenhum resultado encontrado</h3>
                        <p style={{ margin: 0, fontSize: '14px' }}>
                            Tente buscar por termos mais genéricos ou verifique se os sites estão ativos.
                        </p>
                    </div>
                )}

                {Object.entries(results).map(([domain, prods]) => (
                    <ResultGroup key={domain} domain={domain} products={prods} />
                ))}
            </div>
        </div>
    );
}


