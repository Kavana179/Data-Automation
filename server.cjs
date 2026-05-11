const express = require('express');
const sql = require('mssql');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// SQL Server connection pooles
let pool = null;

// Migration history is kept in memory for the developer console
const migrationHistory = [];
const MIGRATION_HISTORY_LIMIT = 20;

function recordMigrationHistory(entry) {
  migrationHistory.unshift(entry);
  if (migrationHistory.length > MIGRATION_HISTORY_LIMIT) {
    migrationHistory.pop();
  }
}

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

// ============================================
// MIGRATION ENDPOINTS
// ============================================

// Get table schema (columns and types)
app.post('/api/get-table-schema', async (req, res) => {
  try {
    const { type, host, port, database, username, password, tableName } = req.body;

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
    const query = `
      SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = '${tableName}'
      AND TABLE_CATALOG = '${database}'
      ORDER BY ORDINAL_POSITION
    `;

    const result = await pool.request().query(query);

    const columns = result.recordset.map(row => ({
      name: row.COLUMN_NAME,
      type: row.DATA_TYPE,
      nullable: row.IS_NULLABLE === 'YES',
      default: row.COLUMN_DEFAULT
    }));

    res.json({
      success: true,
      tableName: tableName,
      columns: columns
    });

  } catch (error) {
    console.error('Error fetching table schema:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch table schema'
    });
  }
});

// Execute migration with column mapping and transformations
app.post('/api/execute-migration', async (req, res) => {
  let migrationPool = null;
  let poolToUse = null;
  try {
    const { 
      type, host, port, database, username, password,
      sourceTable,
      targetTable,
      columnMappings,  // Array of { sourceColumn, targetColumn, transform? }
      batchSize = 100,
      clearTarget = false
    } = req.body;

    console.log('=== MIGRATION DEBUG ===');
    console.log('Request body keys:', Object.keys(req.body));
    console.log('Source Table:', sourceTable);
    console.log('Target Table:', targetTable);
    console.log('Column Mappings:', JSON.stringify(columnMappings, null, 2));
    console.log('Has credentials:', { type, host, port, database: !!database, username: !!username, password: !!password });

    // Check if credentials are provided in request, otherwise fallback to global pool
    if (host && database && username && password) {
      // Create a new connection pool for migration using provided credentials
      const config = {
        server: host,
        port: parseInt(port) || 1433,
        database: database,
        user: username,
        password: password,
        options: {
          encrypt: false,
          trustServerCertificate: true,
          connectionTimeout: 30000,
          requestTimeout: 30000,
        },
        pool: {
          max: 10,
          min: 0,
          idleTimeoutMillis: 30000
        }
      };

      migrationPool = new sql.ConnectionPool(config);
      await migrationPool.connect();
      poolToUse = migrationPool;
      console.log('Created new migration pool');
    } else if (pool) {
      // Fallback to global pool (for backwards compatibility)
      poolToUse = pool;
      console.log('Using global pool');
    } else {
      return res.status(400).json({
        success: false,
        error: 'No database connection. Please provide credentials or test connection first.'
      });
    }

    if (!sourceTable || !targetTable || !columnMappings || columnMappings.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Source table, target table, and column mappings are required'
      });
    }

    // Step 1: Fetch data from source table
    const sourceQuery = `SELECT * FROM [${sourceTable}]`;
    const sourceResult = await poolToUse.request().query(sourceQuery);
    const sourceData = sourceResult.recordset;

    console.log(`Fetched ${sourceData.length} rows from source table`);
    console.log('Sample source row:', JSON.stringify(sourceData[0], null, 2));

    if (sourceData.length === 0) {
      const historyEntry = {
        id: `history-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sourceTable,
        targetTable,
        sourceRows: 0,
        rowsMigrated: 0,
        columnMappings: columnMappings.length,
        transformations: columnMappings.filter(m => m.transform).length,
        status: 'no_data',
        message: 'No data to migrate',
        preview: []
      };
      recordMigrationHistory(historyEntry);
      return res.json({
        success: true,
        message: 'No data to migrate',
        rowsMigrated: 0,
        historyId: historyEntry.id,
        migratedData: []
      });
    }

    // Step 2: Transform data based on column mappings
    const transformedData = sourceData.map(row => {
      const transformedRow = {};
      
      columnMappings.forEach(mapping => {
        const sourceValue = row[mapping.sourceColumn];
        let targetValue = sourceValue;

        // Apply transformation if specified
        if (mapping.transform) {
          switch (mapping.transform.type) {
            case 'split':
              // Split a value by delimiter (e.g., "John Doe" -> "John", "Doe")
              if (sourceValue && typeof sourceValue === 'string') {
                const rawDelimiter = mapping.transform.delimiter || ' ';
                const delimiter = rawDelimiter.replace(/^"(.*)"$/, '$1') || ' ';
                const parts = sourceValue.split(delimiter);
                const partIndex =
                  typeof mapping.transform.partIndex === 'number'
                    ? mapping.transform.partIndex
                    : parseInt(mapping.transform.partIndex, 10) || 0; // 0 = first part, 1 = second part, etc.
                targetValue = parts[partIndex] || null;
              }
              break;
              
            case 'concat':
              // Concatenate multiple source columns
              if (mapping.transform.columns && Array.isArray(mapping.transform.columns)) {
                const rawDelimiter = mapping.transform.delimiter || ' ';
                const delimiter = rawDelimiter.replace(/^"(.*)"$/, '$1') || ' ';
                targetValue = mapping.transform.columns
                  .map(col => row[col])
                  .filter(v => v !== null && v !== undefined)
                  .join(delimiter);
              }
              break;
              
            case 'uppercase':
              targetValue = sourceValue ? String(sourceValue).toUpperCase() : null;
              break;
              
            case 'lowercase':
              targetValue = sourceValue ? String(sourceValue).toLowerCase() : null;
              break;
              
            case 'trim':
              targetValue = sourceValue ? String(sourceValue).trim() : null;
              break;
              
            case 'substring':
              if (sourceValue && typeof sourceValue === 'string') {
                const start = mapping.transform.start || 0;
                const length = mapping.transform.length || undefined;
                targetValue = length ? sourceValue.substring(start, start + length) : sourceValue.substring(start);
              }
              break;
              
            case 'typecast':
              // Convert data type
              const targetType = mapping.transform.targetType;
              if (sourceValue !== null && sourceValue !== undefined) {
                switch (targetType) {
                  case 'number':
                    targetValue = parseFloat(sourceValue) || 0;
                    break;
                  case 'integer':
                    targetValue = parseInt(sourceValue) || 0;
                    break;
                  case 'string':
                    targetValue = String(sourceValue);
                    break;
                  case 'boolean':
                    targetValue = Boolean(sourceValue);
                    break;
                  default:
                    targetValue = sourceValue;
                }
              }
              break;
              
            case 'constant':
              // Use a constant value
              targetValue = mapping.transform.value;
              break;
              
            case 'conditional':
              // Conditional mapping
              const condition = mapping.transform.condition; // { column, operator, value }
              if (condition) {
                const condValue = row[condition.column];
                let match = false;
                switch (condition.operator) {
                  case 'equals':
                    match = condValue === condition.value;
                    break;
                  case 'not_equals':
                    match = condValue !== condition.value;
                    break;
                  case 'contains':
                    match = String(condValue).includes(condition.value);
                    break;
                  case 'greater_than':
                    match = Number(condValue) > Number(condition.value);
                    break;
                  case 'less_than':
                    match = Number(condValue) < Number(condition.value);
                    break;
                  default:
                    match = false;
                }
                targetValue = match ? mapping.transform.trueValue : mapping.transform.falseValue;
              }
              break;
              
            case 'sort_asc':
              // Sort is applied to the entire dataset, not individual rows
              targetValue = sourceValue;
              break;
            
            case 'sort_desc':
              // Sort is applied to the entire dataset, not individual rows
              targetValue = sourceValue;
              break;

            case 'filter':
              const operator = mapping.transform.operator;
              const filterValue = mapping.transform.value;

              let shouldKeep = true;
              switch (operator) {
                case 'equals':
                  shouldKeep =
                    String(sourceValue).toLowerCase() ===
                    String(filterValue).toLowerCase();
                  break;

                case 'greater_than':
                  shouldKeep =
                    Number(sourceValue) > Number(filterValue);
                  break;

                case 'less_than':
                  shouldKeep =
                    Number(sourceValue) < Number(filterValue);
                  break;

                default:
                  shouldKeep = true;
              }

  // mark row to skip
              if (!shouldKeep) {
                row.__skip = true;
              }

              targetValue = sourceValue;
              break;

            case 'aggregate':
              
              targetValue = sourceValue;
              break;
          }
        }
        
        transformedRow[mapping.targetColumn] = targetValue;
      });
      
      return transformedRow;
    });

    console.log('Sample transformed row:', JSON.stringify(transformedData[0], null, 2));

    console.log(`Transformed ${transformedData.length} rows`);
    console.log('Sample transformed row:', JSON.stringify(transformedData[0], null, 2));

    // Check if sorting is requested
    let sortMapping = null;
    for (const mapping of columnMappings) {
      if (mapping.transform && (mapping.transform.type === 'sort_asc' || mapping.transform.type === 'sort_desc')) {
        sortMapping = mapping;
        break;
      }
    }

    if (sortMapping) {
      const sortColumn = sortMapping.targetColumn;
      const reverse = sortMapping.transform.type === 'sort_desc';
      transformedData.sort((a, b) => {
        const aVal = a[sortColumn];
        const bVal = b[sortColumn];
        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        if (aVal < bVal) return reverse ? 1 : -1;
        if (aVal > bVal) return reverse ? -1 : 1;
        return 0;
      });
      console.log(`Sorted data by ${sortColumn} in ${reverse ? 'descending' : 'ascending'} order`);
    }

    // Step 3: Clear target table if requested
    if (clearTarget) {
      const truncateQuery = `TRUNCATE TABLE [${targetTable}]`;
      await migrationPool.request().query(truncateQuery);
      console.log('Cleared target table');
    }

    // Step 4: Insert transformed data into target table
    const targetColumns = columnMappings.map(m => m.targetColumn);
    const batchInserts = [];
    let rowsInserted = 0;

    // Process in batches
    for (let i = 0; i < transformedData.length; i += batchSize) {
      const batch = transformedData.slice(i, i + batchSize);
      
      // Build INSERT query for the batch
      const columnsStr = targetColumns.map(col => `[${col}]`).join(', ');
      
      for (const row of batch) {
        const values = targetColumns.map(col => {
          const value = row[col];
          if (value === null || value === undefined) {
            return 'NULL';
          } else if (typeof value === 'number') {
            return value;
          } else if (typeof value === 'boolean') {
            return value ? 1 : 0;
          } else {
            // Escape single quotes for string values
            return `'${String(value).replace(/'/g, "''")}'`;
          }
        }).join(', ');
        
        const insertQuery = `INSERT INTO [${targetTable}] (${columnsStr}) VALUES (${values})`;
        console.log('INSERT Query:', insertQuery);
        batchInserts.push(insertQuery);
      }
    }

    // Execute all INSERT queries
    for (const query of batchInserts) {
      try {
        await migrationPool.request().query(query);
        rowsInserted++;
      } catch (insertError) {
        console.error('Error inserting row:', insertError);
      }
    }

    console.log(`Inserted ${rowsInserted} rows into target table`);
    console.log('=== END MIGRATION DEBUG ===');

    const previewRows = transformedData.slice(0, 20);
    const historyEntry = {
      id: `history-${Date.now()}`,
      timestamp: new Date().toISOString(),
      sourceTable,
      targetTable,
      sourceRows: sourceData.length,
      rowsMigrated: rowsInserted,
      columnMappings: columnMappings.length,
      transformations: columnMappings.filter(m => m.transform).length,
      status: 'success',
      message: `Successfully migrated ${rowsInserted} rows`,
      preview: previewRows
    };
    recordMigrationHistory(historyEntry);

    // Close the migration pool
    if (migrationPool) {
      await migrationPool.close();
    }

    res.json({
      success: true,
      message: `Successfully migrated ${rowsInserted} rows`,
      sourceTable,
      targetTable,
      sourceRows: sourceData.length,
      rowsMigrated: rowsInserted,
      columnMappings: columnMappings.length,
      transformations: columnMappings.filter(m => m.transform).length,
      migratedData: previewRows, // Return first 20 transformed rows for preview
      historyId: historyEntry.id
    });

  } catch (error) {
    console.error('Migration error:', error);
    const historyEntry = {
      id: `history-${Date.now()}`,
      timestamp: new Date().toISOString(),
      sourceTable: req.body?.sourceTable || 'unknown',
      targetTable: req.body?.targetTable || 'unknown',
      sourceRows: 0,
      rowsMigrated: 0,
      columnMappings: (req.body?.columnMappings || []).length,
      transformations: ((req.body?.columnMappings || []).filter(m => m.transform).length),
      status: 'error',
      message: error?.message || 'Migration failed',
      preview: []
    };
    recordMigrationHistory(historyEntry);
    // Close the migration pool on error
    if (migrationPool) {
      try {
        await migrationPool.close();
      } catch (closeError) {
        console.error('Error closing migration pool:', closeError);
      }
    }
    res.status(500).json({
      success: false,
      error: error.message || 'Migration failed'
    });
  }
});

app.get('/api/migration-history', (req, res) => {
  res.json({
    success: true,
    history: migrationHistory
  });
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
