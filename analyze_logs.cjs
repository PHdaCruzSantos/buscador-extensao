const fs = require('fs');

const logPath = 'docs/logs/telemetry_logs_1771592210317.json';
const targetDomains = ['www.leroymerlin.com.br', 'www.telhanorte.com.br'];

try {
    const data = fs.readFileSync(logPath, 'utf8');
    const logs = JSON.parse(data);

    const relevantLogs = logs.filter(log => targetDomains.includes(log.domain));

    // Group by domain
    const domainLogs = {};
    targetDomains.forEach(d => domainLogs[d] = []);

    relevantLogs.forEach(log => {
        if (domainLogs[log.domain]) {
            domainLogs[log.domain].push(log);
        }
    });

    // Analyze each domain
    Object.keys(domainLogs).forEach(domain => {
        console.log(`\n=== Analysis for ${domain} ===`);
        const dLogs = domainLogs[domain];

        // Check for successes
        const successes = dLogs.filter(l => l.level === 'success' || (l.metadata && l.metadata.count !== undefined));
        console.log(`Success entries: ${successes.length}`);
        successes.forEach(s => {
            console.log(`  - [${new Date(s.timestamp).toISOString()}] ${s.message} (Count: ${s.metadata?.count})`);
        });

        // Check for warnings/errors
        const errors = dLogs.filter(l => l.level === 'warn' || l.level === 'error');
        console.log(`Error/Warn entries: ${errors.length}`);
        errors.forEach(e => {
            console.log(`  - [${new Date(e.timestamp).toISOString()}] ${e.level.toUpperCase()}: ${e.message}`);
        });

        // Check for specific scraper info
        const scraperLogs = dLogs.filter(l => l.source === 'scraper');
        console.log(`Scraper Specific Logs: ${scraperLogs.length}`);
    });

} catch (e) {
    console.error("Error parsing logs:", e);
}
