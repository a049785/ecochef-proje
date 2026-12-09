/**
 * EcoChef - Configuração da Base de Dados (Azure SQL / SQL Server)
 * Usa mssql (Tedious) para ligação ao Azure SQL Database
 */
require('dotenv').config();
const sql = require('mssql');

// Configuração da ligação ao Azure SQL Database
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER, // ex: sql-ecochef.database.windows.net
    database: process.env.DB_NAME, // ex: sqldb-ecochef
    port: parseInt(process.env.DB_PORT) || 1433,
    options: {
        encrypt: true, // Obrigatório para Azure SQL
        trustServerCertificate: false,
        enableArithAbort: true,
    },
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000,
    },
};

let poolPromise = null;

/**
 * Obtém o pool de ligações (cria se não existir)
 */
async function getPool() {
    if (!poolPromise) {
        poolPromise = new sql.ConnectionPool(dbConfig)
            .connect()
            .then(pool => {
                console.log('[DB] Ligação ao Azure SQL estabelecida');
                return pool;
            })
            .catch(err => {
                console.error('[DB] Erro ao ligar à base de dados:', err);
                poolPromise = null; // Permite nova tentativa
                throw err;
            });
    }
    return poolPromise;
}

/**
 * Executa uma query com parâmetros (preparada)
 * @param {string} sqlQuery - Query SQL
 * @param {Object} params - Parâmetros nomeados { nome: valor }
 * @returns {Promise<sql.IResult<any>>}
 */
async function query(sqlQuery, params = {}) {
    const pool = await getPool();
    const request = pool.request();

    // Adicionar parâmetros tipados
    Object.entries(params).forEach(([key, value]) => {
        request.input(key, value);
    });

    return request.query(sqlQuery);
}

/**
 * Executa uma query que devolve uma única linha
 */
async function queryOne(sqlQuery, params = {}) {
    const result = await query(sqlQuery, params);
    return result.recordset[0] || null;
}

/**
 * Executa uma query que devolve múltiplas linhas
 */
async function queryAll(sqlQuery, params = {}) {
    const result = await query(sqlQuery, params);
    return result.recordset;
}

/**
 * Executa um INSERT/UPDATE/DELETE e devolve linhas afetadas
 */
async function execute(sqlQuery, params = {}) {
    const pool = await getPool();
    const request = pool.request();
    Object.entries(params).forEach(([key, value]) => {
        request.input(key, value);
    });
    const result = await request.query(sqlQuery);
    return result.rowsAffected[0];
}

/**
 * Fecha o pool (para graceful shutdown)
 */
async function closePool() {
    if (poolPromise) {
        const pool = await poolPromise;
        await pool.close();
        poolPromise = null;
        console.log('[DB] Pool fechado');
    }
}

// Testar ligação na inicialização (não bloqueante)
getPool().catch(err => {
    console.warn('[DB] Ligação inicial falhou (tentará novamente no primeiro request):', err.message);
});

module.exports = {
    query,
    queryOne,
    queryAll,
    execute,
    getPool,
    closePool,
    sql, // Exportar mssql para tipos se necessário (ex: sql.Int, sql.VarChar)
};