/**
 * EcoChef - Executar Schema SQL na Base de Dados
 * Uso: node scripts/runSchema.js
 * Lê schema.txt e executa statement a statement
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

async function runSchema() {
    const schemaPath = path.join(__dirname, '..', '..', 'schema.txt');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('[Schema] A ligar à base de dados...');
    const pool = new sql.ConnectionPool(dbConfig);

    try {
        await pool.connect();
        console.log('[Schema] Ligado com sucesso!');

        // Dividir em statements individuais (separados por ; seguido de newline)
        // Manter GO statements se existirem (SQL Server)
        const statements = schemaSql
            .split(/\n\s*GO\s*\n/gi)  // Separar por GO
            .flatMap(block => block.split(/;\s*\n/))  // Depois por ;
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        console.log(`[Schema] ${statements.length} statements para executar`);

        for (let i = 0; i < statements.length; i++) {
            const stmt = statements[i];
            try {
                await pool.request().query(stmt);
                if ((i + 1) % 10 === 0 || i === statements.length - 1) {
                    console.log(`[Schema] Executados ${i + 1}/${statements.length}`);
                }
            } catch (err) {
                // Ignorar erros de "já existe" para tabelas/constraints
                if (err.number === 2714 || // There is already an object named
                    err.number === 1750 || // Could not create constraint
                    err.number === 1913) { // The operation failed because an index or statistics with name
                    console.log(`[Schema] Statement ${i + 1} ignorado (já existe): ${err.message.split('\n')[0]}`);
                } else {
                    console.error(`[Schema] Erro no statement ${i + 1}:`, err.message);
                    console.error('Statement:', stmt.substring(0, 200) + '...');
                    throw err;
                }
            }
        }

        console.log('[Schema] ✅ Schema aplicado com sucesso!');
    } catch (err) {
        console.error('[Schema] ❌ Erro fatal:', err);
        process.exit(1);
    } finally {
        await pool.close();
    }
}

runSchema();