/**
 * EcoChef - Executar Seed SQL na Base de Dados
 * Uso: node scripts/runSeed.js
 * Lê seed.txt e executa statement a statement
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const sql = require('mssql');

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_NAME,
    port: parseInt(process.env.DB_PORT) || 1433,
    options: {
        encrypt: true,
        trustServerCertificate: false,
        enableArithAbort: true,
    },
};

async function runSeed() {
    const seedPath = path.join(__dirname, '..', '..', 'seed.txt');
    const seedSql = fs.readFileSync(seedPath, 'utf8');

    console.log('[Seed] A ligar à base de dados...');
    const pool = new sql.ConnectionPool(dbConfig);

    try {
        await pool.connect();
        console.log('[Seed] Ligado com sucesso!');

        // Dividir em statements individuais
        const statements = seedSql
            .split(/\n\s*GO\s*\n/gi)
            .flatMap(block => block.split(/;\s*\n/))
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        console.log(`[Seed] ${statements.length} statements para executar`);

        for (let i = 0; i < statements.length; i++) {
            const stmt = statements[i];
            try {
                await pool.request().query(stmt);
                if ((i + 1) % 5 === 0 || i === statements.length - 1) {
                    console.log(`[Seed] Executados ${i + 1}/${statements.length}`);
                }
            } catch (err) {
                // Ignorar erros de duplicados (PK/UNIQUE)
                if (err.number === 2627 || // Violation of PRIMARY KEY constraint
                    err.number === 2601) { // Cannot insert duplicate key
                    console.log(`[Seed] Statement ${i + 1} ignorado (duplicado): ${err.message.split('\n')[0]}`);
                } else {
                    console.error(`[Seed] Erro no statement ${i + 1}:`, err.message);
                    console.error('Statement:', stmt.substring(0, 300) + '...');
                    throw err;
                }
            }
        }

        console.log('[Seed] ✅ Seed aplicado com sucesso!');
    } catch (err) {
        console.error('[Seed] ❌ Erro fatal:', err);
        process.exit(1);
    } finally {
        await pool.close();
    }
}

runSeed();