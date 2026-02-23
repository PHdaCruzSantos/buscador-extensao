import { useState } from "react";
import { ResultGroup } from "./ResultGroup";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import TableViewIcon from '@mui/icons-material/TableView';
import FilterAltIcon from '@mui/icons-material/FilterAlt';

type Product = {
    title: string;
    price: string | number;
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
    isSearching: boolean;
}

export function ResultsView({ results, onBack, query, statuses, isSearching }: ResultsViewProps) {
    const hasResults = Object.keys(results).length > 0;
    const totalResults = Object.values(results).reduce((acc, curr) => acc + curr.length, 0);
    const [isExporting, setIsExporting] = useState(false);

    const exportToCSV = () => {
        try {
            const BOM = '\uFEFF';
            const headers = ["Data", "Loja", "Produto", "Preço", "Link do Produto", "Link da Imagem"];
            const rows = [headers];
            const dateStr = new Date().toLocaleString('pt-BR');

            Object.entries(results).forEach(([domain, prods]) => {
                // Formatting store name
                const cleanDomain = domain.replace('www.', '');
                const storeName = cleanDomain.charAt(0).toUpperCase() + cleanDomain.slice(1);

                prods.forEach(p => {
                    // Determine price string
                    let priceStr = p.price.toString();
                    if (typeof p.price === 'number') {
                        priceStr = p.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                    }

                    const cleanTitle = p.title.replace(/"/g, '""').trim();

                    // Spreadsheets formula for image: =IMAGE("url")
                    // Excel requires string arguments to be wrapped in double quotes in formulas.
                    // E.g. '=IMAGE("https://example.com/img.jpg")'
                    // In a CSV file, if the cell contains quotes, the entire CSV field should be wrapped in quotes
                    // and any internal quotes should be doubled: ""
                    // Resulting CSV cell: "=IMAGE(""https://example.com/img.jpg"")"
                    const imageFormula = `"=IMAGE(""${p.image}"")"`;

                    rows.push([
                        `"${dateStr}"`,
                        `"${storeName}"`, // Use grouping domain, not scraping strategy
                        `"${cleanTitle}"`,
                        `"${priceStr}"`,
                        `"${p.url}"`,
                        imageFormula
                    ]);
                });
            });

            const csvContent = BOM + rows.map(e => e.join(";")).join("\r\n");
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `busca_mp_${query.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error("Erro ao exportar CSV:", error);
            alert("Erro ao gerar o arquivo CSV.");
        }
    };

    const convertImageToBase64 = (url: string): Promise<string | null> => {
        return new Promise((resolve) => {
            if (!url) return resolve(null);

            // Timeout to prevent hanging
            const timeoutId = setTimeout(() => resolve(null), 3000);

            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.src = url;
            img.onload = () => {
                clearTimeout(timeoutId);
                const canvas = document.createElement('canvas');
                // Limit resolution for PDF size
                const maxSize = 100;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxSize) {
                        height *= maxSize / width;
                        width = maxSize;
                    }
                } else {
                    if (height > maxSize) {
                        width *= maxSize / height;
                        height = maxSize;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return resolve(null);

                // Fill white background for transparent images
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, width, height);

                ctx.drawImage(img, 0, 0, width, height);
                try {
                    const dataURL = canvas.toDataURL('image/jpeg', 0.7); // Compress JPEG
                    resolve(dataURL);
                } catch {
                    resolve(null);
                }
            };
            img.onerror = () => {
                clearTimeout(timeoutId);
                resolve(null);
            };
        });
    };

    const exportToPDF = async () => {
        if (isExporting) return;
        setIsExporting(true);

        try {
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.width;

            // --- HEADER ---
            doc.setFillColor(37, 99, 235); // Blue header background
            doc.rect(0, 0, pageWidth, 35, 'F');

            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.text("Relatório de Busca", 14, 20);

            doc.setFontSize(12);
            doc.setFont('helvetica', 'normal');
            doc.text("MP Buscador", 14, 30);

            // --- META INFO ---
            doc.setTextColor(100, 100, 100);
            doc.setFontSize(10);
            const dateStr = new Date().toLocaleString('pt-BR');
            doc.text(`Termo buscado: "${query}"`, 14, 50);
            doc.text(`Data: ${dateStr}`, 14, 55);
            doc.text(`Total de resultados: ${totalResults}`, 14, 60);

            let finalY = 75;
            const domains = Object.entries(results);

            for (const [domain, prods] of domains) {
                if (finalY > 250) {
                    doc.addPage();
                    finalY = 20;
                }


                doc.setFillColor(71, 85, 105); // Slate-600 background for domain header
                doc.rect(5, finalY - 6, pageWidth - 10, 12, 'F');

                doc.setFontSize(14);
                doc.setTextColor(255, 255, 255); // White text
                doc.setFont('helvetica', 'bold');

                // Capitalize first letter of domain nicely
                const rawDomain = domain.replace('www.', '');
                const cleanDomain = rawDomain.charAt(0).toUpperCase() + rawDomain.slice(1);

                doc.text(cleanDomain, 9, finalY + 2);
                finalY += 10; // Extra padding between header and first table row

                // Process Rows
                const processedProds = await Promise.all(prods.map(async (p) => {
                    const base64 = await convertImageToBase64(p.image);
                    let priceStr = p.price.toString();
                    if (typeof p.price === 'number') {
                        priceStr = p.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                    } else if (!priceStr.includes('R$') && !priceStr.includes('$')) {
                        priceStr = `R$ ${priceStr}`;
                    }

                    return {
                        image: base64,
                        title: p.title.length > 60 ? p.title.substring(0, 60) + '...' : p.title,
                        price: priceStr,
                        link: p.url,
                        source: p.source
                    };
                }));

                const bodyData = processedProds.map(p => [
                    '', // Image placeholder
                    p.title,
                    p.price,
                    'Acessar'
                ]);

                autoTable(doc, {
                    startY: finalY,
                    margin: { left: 5, right: 5 },
                    head: [['Imagem', 'Produto', 'Preço', 'Link']],
                    body: bodyData,
                    theme: 'grid',
                    headStyles: {
                        fillColor: [241, 245, 249],
                        textColor: [71, 85, 105],
                        fontStyle: 'bold',
                        lineWidth: 0.1,
                        lineColor: [203, 213, 225],
                        halign: 'center' // Align headers to center generally
                    },
                    bodyStyles: {
                        textColor: [51, 65, 85],
                        fontSize: 10,
                        minCellHeight: 35,
                        valign: 'middle'
                    },
                    alternateRowStyles: {
                        fillColor: [250, 250, 252]     // Very subtle stripe
                    },
                    columnStyles: {
                        0: { cellWidth: 25, halign: 'center' }, // Image column wider
                        1: { cellWidth: 'auto', halign: 'left' },   // Title
                        2: { cellWidth: 35, halign: 'center', fontStyle: 'bold', textColor: [15, 23, 42] }, // Price
                        3: { cellWidth: 30, halign: 'center', textColor: [255, 255, 255], fontStyle: 'bold' } // Link gets custom button look later
                    },
                    didDrawCell: (data) => {
                        if (data.section === 'body') {
                            const rowIdx = data.row.index;
                            const prod = processedProds[rowIdx];

                            if (!prod) return; // Fix for undefined rows in some autoTable versions

                            // Draw Image (Centered and larger)
                            if (data.column.index === 0 && prod.image) {
                                try {
                                    // Calculate center
                                    const imgWidth = 20;
                                    const imgHeight = 20;
                                    const xOffset = data.cell.x + (data.cell.width - imgWidth) / 2;
                                    const yOffset = data.cell.y + (data.cell.height - imgHeight) / 2;
                                    doc.addImage(prod.image, 'JPEG', xOffset, yOffset, imgWidth, imgHeight);
                                } catch {
                                    // ignore image error
                                }
                            }

                            // Draw Link as a "Button"
                            if (data.column.index === 3) {
                                const btnWidth = 22;
                                const btnHeight = 8;
                                const xOffset = data.cell.x + (data.cell.width - btnWidth) / 2;
                                const yOffset = data.cell.y + (data.cell.height - btnHeight) / 2;

                                // Button Background
                                doc.setFillColor(37, 99, 235); // Blue-600
                                doc.roundedRect(xOffset, yOffset, btnWidth, btnHeight, 1.5, 1.5, 'F');

                                // Text over button
                                doc.setTextColor(255, 255, 255);
                                doc.setFontSize(9);
                                const textWidth = doc.getTextWidth("Acessar");
                                doc.text("Acessar", xOffset + (btnWidth - textWidth) / 2, yOffset + 5.5);

                                // Make it clickable
                                doc.link(xOffset, yOffset, btnWidth, btnHeight, { url: prod.link });
                            }
                        }
                    },
                    didDrawPage: () => {
                        // Footer
                        const pageCount = doc.getNumberOfPages();
                        doc.setFontSize(8);
                        doc.setTextColor(150);
                        doc.text(
                            `Página ${pageCount}`,
                            doc.internal.pageSize.width - 20,
                            doc.internal.pageSize.height - 10
                        );
                    }
                });

                // @ts-expect-error autoTable plugin types are missing this property but it exists at runtime
                finalY = doc.lastAutoTable.finalY + 15;
            }

            doc.save(`relatorio_${query.replace(/\s+/g, '_')}.pdf`);

        } catch (error) {
            console.error("Erro ao gerar PDF:", error);
            alert("Ocorreu um erro ao gerar o PDF. Tente novamente.");
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--color-bg)',
            color: 'var(--color-text)',
            overflow: 'hidden' // Main container hidden overflow
        }}>
            {/* --- Sticky Header --- */}
            <header style={{
                flexShrink: 0,
                background: 'rgba(24, 24, 27, 0.8)', // Zinc-900 with transparency
                backdropFilter: 'blur(16px)', // Higher blur for premium feel
                WebkitBackdropFilter: 'blur(12px)',
                borderBottom: '1px solid var(--color-border)',
                // Add a gradient border overlay
                borderImage: 'var(--gradient-primary) 1',
                borderBottomWidth: '1px',
                borderImageSlice: 1, // Full gradient slice for border-bottom effect check
                // Actually simple styling:
                // box-shadow handled below
                display: 'flex',
                flexDirection: 'column',
                zIndex: 50,
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                position: 'relative'
            }}>
                <style>{`
                    @media (prefers-color-scheme: dark) {
                        header { background: rgba(9, 9, 11, 0.85) !important; }
                    }
                    @keyframes shimmer {
                        0% { background-position: -200% 0; }
                        100% { background-position: 200% 0; }
                    }
                `}</style>

                {/* Row 1: Nav & Title */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 16px 8px 16px',
                }}>
                    <button
                        onClick={onBack}
                        className="hover-scale"
                        title={isSearching ? "Aguarde a busca terminar" : "Voltar para busca"}
                        disabled={isSearching}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: isSearching ? 'not-allowed' : 'pointer',
                            color: isSearching ? 'var(--color-text-secondary)' : 'var(--color-text)',
                            opacity: isSearching ? 0.5 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '8px',
                            borderRadius: '50%',
                            transition: 'all 0.2s',
                            marginRight: '4px'
                        }}
                        onMouseEnter={(e) => {
                            if (!isSearching) e.currentTarget.style.background = 'var(--color-bg-elevated)';
                        }}
                        onMouseLeave={(e) => {
                            if (!isSearching) e.currentTarget.style.background = 'transparent';
                        }}
                    >
                        <ArrowBackIcon />
                    </button>

                    <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <h2 style={{
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
                            Resultados para "{query}"
                        </h2>
                        <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                            {totalResults} produtos encontrados
                        </span>
                    </div>
                    {/* Global Progress Indicator (Right) */}
                    {Object.values(statuses).some(s => s === 'searching') && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px'
                        }}>
                            <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-end',
                                gap: '2px'
                            }}>
                                <span style={{
                                    fontSize: '11px',
                                    color: 'var(--color-text-secondary)',
                                    fontWeight: 500,
                                    animation: 'pulse 2s infinite'
                                }}>
                                    Buscando...
                                </span>
                            </div>
                            <div style={{
                                width: '80px',
                                height: '4px',
                                background: 'var(--color-border)',
                                borderRadius: '2px',
                                overflow: 'hidden',
                                position: 'relative'
                            }}>
                                <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    height: '100%',
                                    width: '100%',
                                    background: 'linear-gradient(90deg, transparent, var(--color-primary), transparent)',
                                    backgroundSize: '200% 100%',
                                    animation: 'shimmer 1.5s infinite linear',
                                    borderRadius: '2px'
                                }} />
                            </div>
                        </div>
                    )}
                </div>

            </header>
            <div style={{
                flexShrink: 0,
                background: 'var(--color-bg-surface)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderBottom: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 16px',
                zIndex: 49,
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                position: 'relative'
            }}>
                {/* Export Actions (Left) */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: "space-evenly",
                    gap: '16px',
                    height: '100%'
                }}>
                    <span style={{
                        fontSize: '13px',
                        textTransform: 'uppercase',
                        fontWeight: 800,
                        background: 'var(--gradient-text)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'var(--color-primary-dark)',
                        backgroundClip: 'text',
                        letterSpacing: '0.05em',
                        // display: 'none' // Hidden conceptually, but keeping the block structure if the user wanted a title. The user added "CSV:" and "PDF:" anyway.
                    }}>
                        Exportar Dados
                    </span>

                    {hasResults && (
                        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                            {/* CSV Button Block */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{
                                    fontSize: '13px',
                                    fontWeight: 700,
                                    color: '#10b981',
                                    letterSpacing: '0.05em',
                                }}>
                                    CSV:
                                </span>
                                <button
                                    onClick={exportToCSV}
                                    title="Exportar CSV"
                                    className="export-btn"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid var(--color-border)',
                                        background: 'rgba(255,255,255,0.05)',
                                        color: 'var(--color-text)',
                                        fontSize: '12px',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.borderColor = '#10b981';
                                        e.currentTarget.style.color = '#10b981';
                                        e.currentTarget.style.background = 'rgba(16, 185, 129, 0.1)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.borderColor = 'var(--color-border)';
                                        e.currentTarget.style.color = 'var(--color-text)';
                                        e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                                    }}
                                >
                                    <TableViewIcon sx={{ fontSize: 18 }} />
                                    <span className="btn-label">Planilha</span>
                                </button>
                            </div>

                            {/* PDF Button Block */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{
                                    fontSize: '13px',
                                    fontWeight: 700,
                                    color: '#ef4444',
                                    letterSpacing: '0.05em',
                                }}>
                                    PDF:
                                </span>
                                <button
                                    onClick={exportToPDF}
                                    disabled={isExporting}
                                    title="Exportar PDF"
                                    className="export-btn"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid var(--color-border)',
                                        background: 'rgba(255,255,255,0.05)',
                                        color: 'var(--color-text)',
                                        fontSize: '12px',
                                        fontWeight: 500,
                                        cursor: isExporting ? 'wait' : 'pointer',
                                        opacity: isExporting ? 0.7 : 1,
                                        transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                        if (isExporting) return;
                                        e.currentTarget.style.borderColor = '#ef4444';
                                        e.currentTarget.style.color = '#ef4444';
                                        e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                                    }}
                                    onMouseLeave={(e) => {
                                        if (isExporting) return;
                                        e.currentTarget.style.borderColor = 'var(--color-border)';
                                        e.currentTarget.style.color = 'var(--color-text)';
                                        e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                                    }}
                                >
                                    {isExporting ? (
                                        <div className="spinner" style={{ width: 14, height: 14, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                                    ) : (
                                        <PictureAsPdfIcon sx={{ fontSize: 18 }} />
                                    )}
                                    <span className="btn-label">Relatório</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* --- Content --- */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                scrollBehavior: 'smooth',
                padding: '16px',
                background: 'var(--color-bg)'
            }}>
                {/* Empty State */}
                {!hasResults && Object.values(statuses).every(s => s !== 'searching') && (
                    <div className="fade-in-up" style={{
                        marginTop: '60px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        color: 'var(--color-text-secondary)',
                    }}>
                        <div style={{
                            width: '80px',
                            height: '80px',
                            borderRadius: '50%',
                            background: 'var(--color-bg-elevated)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: '16px',
                            boxShadow: 'var(--shadow-md)'
                        }}>
                            <FilterAltIcon sx={{ fontSize: 40, opacity: 0.5 }} />
                        </div>
                        <h3 style={{ margin: '0 0 8px 0', color: 'var(--color-text)' }}>Nenhum resultado encontrado</h3>
                        <p style={{ maxWidth: '300px', margin: 0 }}>
                            Não encontramos produtos para esta busca. Tente termos mais gerais.
                        </p>
                    </div>
                )}

                {/* Results Grid/List */}
                {Object.entries(results).map(([domain, prods]) => (
                    <div key={domain} className="fade-in-up">
                        <ResultGroup domain={domain} products={prods} />
                    </div>
                ))}

                {/* Contingency Cards for Empty Results */}
                {Object.entries(statuses).map(([domain, status]) => {
                    if (status === 'completed' && (!results[domain] || results[domain].length === 0)) {
                        return (
                            <div key={domain} className="fade-in-up" style={{
                                marginTop: '16px',
                                padding: '16px',
                                borderRadius: '12px',
                                background: 'var(--color-bg-elevated)',
                                border: '1px dashed var(--color-border)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '16px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div style={{
                                        width: '40px',
                                        height: '40px',
                                        borderRadius: '50%',
                                        background: 'var(--color-bg-surface)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: 'var(--color-text-secondary)'
                                    }}>
                                        <FilterAltIcon sx={{ fontSize: 20 }} />
                                    </div>
                                    <div>
                                        <h4 style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 600 }}>
                                            {domain.replace('www.', '')}
                                        </h4>
                                        <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                                            Não encontramos resultados automáticos.
                                        </p>
                                    </div>
                                </div>
                                <a
                                    href={`https://${domain}/search?q=${encodeURIComponent(query)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                        padding: '8px 16px',
                                        borderRadius: '8px',
                                        background: 'rgba(37, 99, 235, 0.1)',
                                        color: '#2563eb',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        textDecoration: 'none',
                                        transition: 'background 0.2s'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(37, 99, 235, 0.2)'}
                                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(37, 99, 235, 0.1)'}
                                >
                                    Abrir Site
                                </a>
                            </div>
                        );
                    }
                    return null;
                })}
            </div>

            <style>{`
                @media (max-width: 480px) {
                    .btn-label { display: none; }
                }
                @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
        </div >
    );
}
