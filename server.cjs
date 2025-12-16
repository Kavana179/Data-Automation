const express = require('express');
const sql = require('mssql');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// SQL Server connection pool
let pool = null;

// Test database connection
app.post('/api/test-connection', async (req, res) => {
  try {
    const { type, host, port, database, username, password } = req.body;

    if (type !== 'sqlserver') {
      return res.status(400).json({
        success: false,
        error: 'Only SQL Server connections are supported'
      });
    }

    // Close existing connection if any
    if (pool) {
      await pool.close();
    }

    // Create connection config
    const config = {
      server: host,
      port: parseInt(port),
      database: database,
      user: username,
      password: password,
      options: {
        encrypt: false, // Set to true for Azure SQL Database
        trustServerCertificate: true, // Set to false for production
        connectionTimeout: 30000,
        requestTimeout: 30000,
      },
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      }
    };

    // Create connection pool
    pool = new sql.ConnectionPool(config);
    await pool.connect();

    // Test the connection with a simple query
    const result = await pool.request().query('SELECT 1 as test');

    res.json({
      success: true,
      message: 'Connection successful',
      data: result.recordset
    });

  } catch (error) {
    console.error('Database connection error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Connection failed'
    });
  }
});

// Get tables from database
app.post('/api/get-tables', async (req, res) => {
  try {
    const { type, host, port, database, username, password } = req.body;

    if (!pool) {
      return res.status(400).json({
        success: false,
        error: 'No active database connection. Please test connection first.'
      });
    }

    // Query to get all user tables
    const query = `
      SELECT TABLE_NAME
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_TYPE = 'BASE TABLE'
      AND TABLE_CATALOG = '${database}'
      ORDER BY TABLE_NAME
    `;

    const result = await pool.request().query(query);

    const tables = result.recordset.map(row => row.TABLE_NAME);

    res.json({
      success: true,
      tables: tables
    });

  } catch (error) {
    console.error('Error fetching tables:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch tables'
    });
  }
});

// Get table data
app.post('/api/get-table-data', async (req, res) => {
  try {
    const { type, host, port, database, username, password, tableName, limit = 100 } = req.body;

    if (!pool) {
      return res.status(400).json({
        success: false,
        error: 'No active database connection. Please test connection first.'
      });
    }

    if (!tableName) {
      return res.status(400).json({
        success: false,
        error: 'Table name is required'
      });
    }

    // Query to get column metadata
    const columnQuery = `
      SELECT COLUMN_NAME, DATA_TYPE
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = '${tableName}'
      AND TABLE_CATALOG = '${database}'
      ORDER BY ORDINAL_POSITION
    `;

    const columnResult = await pool.request().query(columnQuery);

    const columns = columnResult.recordset.map(row => ({
      name: row.COLUMN_NAME,
      type: row.DATA_TYPE
    }));

    // Query to get table data with limit
    const dataQuery = `SELECT TOP ${limit} * FROM [${tableName}]`;

    const dataResult = await pool.request().query(dataQuery);

    res.json({
      success: true,
      tableName: tableName,
      columns: columns,
      data: dataResult.recordset,
      rowCount: dataResult.recordset.length
    });

  } catch (error) {
    console.error('Error fetching table data:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch table data'
    });
  }
});

// Execute custom SQL query
app.post('/api/execute-query', async (req, res) => {
  try {
    const { type, host, port, database, username, password, query } = req.body;

    console.log('=== EXECUTE QUERY DEBUG ===');
    console.log('Database:', database);
    console.log('Query:', query);

    if (!pool) {
      return res.status(400).json({
        success: false,
        error: 'No active database connection. Please test connection first.'
      });
    }

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Query is required'
      });
    }

    // Execute the query
    const result = await pool.request().query(query);

    console.log('Result rowCount:', result.recordset.length);
    console.log('Result data:', JSON.stringify(result.recordset.slice(0, 5), null, 2)); // Log first 5 rows
    console.log('=== END DEBUG ===');

    res.json({
      success: true,
      query: query,
      columns: result.recordset.length > 0 ? Object.keys(result.recordset[0]) : [],
      data: result.recordset,
      rowCount: result.recordset.length,
      rowsAffected: result.rowsAffected?.[0] || 0
    });

  } catch (error) {
    console.error('Error executing query:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to execute query'
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'Database Migration API'
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down server...');
  if (pool) {
    await pool.close();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down server...');
  if (pool) {
    await pool.close();
  }
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Database API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});