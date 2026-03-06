try:
    from google.generativeai import GenerativeModel, configure
    _HAS_GENERATIVEAI = True
except Exception:
    GenerativeModel = None
    configure = None
    _HAS_GENERATIVEAI = False
from contextlib import asynccontextmanager
from datetime import datetime
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
import pyodbc
from pydantic import BaseModel
from typing import Optional, List, Any, Dict, Tuple
import os
import signal
import sys
import json
import re
import uuid
try:
    from google.genai import types
    from google import genai
    _HAS_GENAI = True
except Exception:
    types = None
    genai = None
    _HAS_GENAI = False

@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    close_pool()

app = FastAPI(
    lifespan=lifespan,
    title="Database Migration API",
    description="API for database operations and migrations",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global connection pool
pool = None

# Migration history (kept in memory for the running process)
migration_history = []
MIGRATION_HISTORY_LIMIT = 20

def record_migration_history(entry: dict):
    migration_history.insert(0, entry)
    if len(migration_history) > MIGRATION_HISTORY_LIMIT:
        migration_history.pop()

# Global LLM API key (deprecated - now passed per request)
# api_key = ""

# Pydantic models
class ConnectionRequest(BaseModel):
    type: str
    host: str
    port: str
    database: str
    username: str
    password: str

class TableDataRequest(BaseModel):
    type: str
    host: str
    port: str
    database: str
    username: str
    password: str
    tableName: str
    limit: int = 100

class ExecuteQueryRequest(BaseModel):
    type: str
    host: str
    port: str
    database: str
    username: str
    password: str
    query: str

class MigrationRequest(BaseModel):
    type: str
    host: str
    port: str
    database: str
    username: str
    password: str
    sourceTable: str
    targetTable: str
    columnMappings: list
    batchSize: int = 100
    clearTarget: bool = False

class GenerateTransformRequest(BaseModel):
    apiKey: str
    prompt: str
    schema: Dict[str, Any]

class ValidateTransformRequest(BaseModel):
    apiKey: str
    code: str
    schema: Dict[str, Any]

class TableSchemaRequest(BaseModel):
    type: str
    host: str
    port: str
    database: str
    username: str
    password: str
    tableName: str

class TestTransformRequest(BaseModel):
    apiKey: str
    code: str
    sampleData: List[Dict[str, Any]]

def escape_identifier(identifier: str) -> str:
    """Escape SQL identifier by replacing closing brackets and wrapping in brackets"""
    if not identifier:
        return identifier
    # Replace any closing brackets with double closing brackets for escaping
    escaped = identifier.replace("]", "]]")
    return f"[{escaped}]"

def has_significant_value(value: Any) -> bool:
    """Return True if the value is not empty or null-looking."""
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, (list, dict, set)) and len(value) == 0:
        return False
    return True

def evaluate_source_column_presence(rows: List[Dict[str, Any]], column_name: Optional[str]) -> Tuple[bool, Any, Optional[str]]:
    """Check if a source column exists and contains at least one non-empty value."""
    if not column_name:
        return False, None, "Source column name missing"
    if not rows:
        return False, None, "No source rows available"

    column_found = False
    for row in rows:
        if column_name not in row:
            continue
        column_found = True
        value = row[column_name]
        if has_significant_value(value):
            return True, value, None

    if not column_found:
        return False, None, "Source column not found in fetched data"
    return False, None, "Source column contains only null/empty values"

def fetch_target_column_sample(cursor, table_name: str, column_name: Optional[str]) -> Tuple[Any, Optional[str]]:
    """Fetch one non-null sample value from the target column for validation."""
    if not column_name:
        return None, "Target column name missing"

    escaped_table = escape_identifier(table_name)
    escaped_column = escape_identifier(column_name)
    query = f"SELECT TOP 1 {escaped_column} FROM {escaped_table} WHERE {escaped_column} IS NOT NULL"

    try:
        cursor.execute(query)
        row = cursor.fetchone()
        value = row[0] if row and len(row) > 0 else None
        return value, None
    except Exception as exc:
        return None, str(exc)

def get_connection_string(config: dict) -> str:
    """Build SQL Server connection string"""
    return (
        f"DRIVER={{ODBC Driver 17 for SQL Server}};"
        f"SERVER={config['host']},{config['port']};"
        f"DATABASE={config['database']};"
        f"UID={config['username']};"
        f"PWD={config['password']};"
        f"Encrypt=no;"
        f"TrustServerCertificate=yes;"
        f"Connection Timeout=30;"
        f"Request Timeout=30;"
    )

def close_pool():
    """Close the connection pool"""
    global pool
    if pool:
        try:
            pool.close()
        except Exception:
            pass
        pool = None

# Health check endpoint
@app.get("/api/health")
async def health_check():
    return {
        "status": "OK",
        "timestamp": str(datetime.now().isoformat()),
        "service": "Database Migration API"
    }

# Test database connection
@app.post("/api/test-connection")
async def test_connection(request: ConnectionRequest):
    global pool
    
    if request.type != 'sqlserver':
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": "Only SQL Server connections are supported"}
        )
    
    try:
        # Close existing connection if any
        close_pool()
        
        # Create connection config
        config = {
            "host": request.host,
            "port": int(request.port),
            "database": request.database,
            "username": request.username,
            "password": request.password
        }
        
        conn_str = get_connection_string(config)
        pool = pyodbc.connect(conn_str)
        
        # Test the connection with a simple query
        cursor = pool.cursor()
        cursor.execute("SELECT 1 as test")
        result = cursor.fetchone()
        cursor.close()
        
        return {
            "success": True,
            "message": "Connection successful",
            "data": [{"test": result[0]}]
        }
        
    except Exception as e:
        close_pool()
        print(f"Database connection error: {e}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": str(e) or "Connection failed"}
        )

# Get tables from database
@app.post("/api/get-tables")
async def get_tables(request: ConnectionRequest):
    global pool
    
    if not pool:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "No active database connection. Please test connection first."}
        )
    
    try:
        # Query to get all user tables
        escaped_db = escape_identifier(request.database)
        query = f"""
            SELECT TABLE_NAME
            FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_TYPE = 'BASE TABLE'
            AND TABLE_CATALOG = ?
            ORDER BY TABLE_NAME
        """
        
        cursor = pool.cursor()
        cursor.execute(query, (request.database,))
        rows = cursor.fetchall()
        cursor.close()
        
        tables = [row[0] for row in rows]
        
        return {
            "success": True,
            "tables": tables
        }
        
    except Exception as e:
        print(f"Error fetching tables: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e) or "Failed to fetch tables"}
        )

# Get table data
@app.post("/api/get-table-data")
async def get_table_data(request: TableDataRequest):
    global pool
    
    if not pool:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "No active database connection. Please test connection first."}
        )
    
    if not request.tableName:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "Table name is required"}
        )
    
    try:
        # Query to get column metadata
        escaped_table = escape_identifier(request.tableName)
        escaped_db = escape_identifier(request.database)
        column_query = f"""
            SELECT COLUMN_NAME, DATA_TYPE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = ?
            AND TABLE_CATALOG = ?
            ORDER BY ORDINAL_POSITION
        """
        
        cursor = pool.cursor()
        cursor.execute(column_query, (request.tableName, request.database))
        column_rows = cursor.fetchall()
        cursor.close()
        
        columns = [{"name": row[0], "type": row[1]} for row in column_rows]
        
        # Query to get table data with limit
        data_query = f"SELECT TOP {request.limit} * FROM {escaped_table}"
        
        cursor = pool.cursor()
        cursor.execute(data_query)
        data_rows = cursor.fetchall()
        cursor.close()
        
        # Convert to list of dicts
        column_names = [col["name"] for col in columns]
        data = []
        for row in data_rows:
            data.append(dict(zip(column_names, row)))
        
        return {
            "success": True,
            "tableName": request.tableName,
            "columns": columns,
            "data": data,
            "rowCount": len(data)
        }
        
    except Exception as e:
        print(f"Error fetching table data: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e) or "Failed to fetch table data"}
        )

# Get table schema
@app.post("/api/get-table-schema")
async def get_table_schema(request: TableSchemaRequest):
    global pool
    
    if not pool:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "No active database connection. Please test connection first."}
        )
    
    if not request.tableName:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "Table name is required"}
        )
    
    try:
        # Query to get column metadata
        escaped_table = escape_identifier(request.tableName)
        escaped_db = escape_identifier(request.database)
        query = f"""
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = ?
            AND TABLE_CATALOG = ?
            ORDER BY ORDINAL_POSITION
        """
        
        cursor = pool.cursor()
        cursor.execute(query, (request.tableName, request.database))
        rows = cursor.fetchall()
        cursor.close()
        
        columns = [{
            "name": row[0],
            "type": row[1],
            "nullable": row[2] == 'YES',
            "default": row[3]
        } for row in rows]
        
        return {
            "success": True,
            "tableName": request.tableName,
            "columns": columns
        }
        
    except Exception as e:
        print(f"Error fetching table schema: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e) or "Failed to fetch table schema"}
        )

# Execute custom SQL query
@app.post("/api/execute-query")
async def execute_query(request: ExecuteQueryRequest):
    global pool
    
    if not pool:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "No active database connection. Please test connection first."}
        )
    
    if not request.query or not request.query.strip():
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "Query is required"}
        )
    
    try:
        print("=== EXECUTE QUERY DEBUG ===")
        print(f"Database: {request.database}")
        print(f"Query: {request.query}")
        
        cursor = pool.cursor()
        cursor.execute(request.query)
        
        # Check if query returns results
        try:
            rows = cursor.fetchall()
            column_names = [column[0] for column in cursor.description] if cursor.description else []
            data = []
            for row in rows:
                data.append(dict(zip(column_names, row)))
            row_count = len(data)
            rows_affected = cursor.rowcount
        except:
            # For INSERT, UPDATE, DELETE operations
            row_count = 0
            rows_affected = cursor.rowcount
            data = []
            column_names = []
        
        cursor.close()
        
        print(f"Result rowCount: {row_count}")
        print(f"Result data: {str(data[:5])}")
        print("=== END DEBUG ===")
        
        return {
            "success": True,
            "query": request.query,
            "columns": column_names,
            "data": data,
            "rowCount": row_count,
            "rowsAffected": rows_affected
        }
        
    except Exception as e:
        print(f"Error executing query: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e) or "Failed to execute query"}
        )

# Execute migration with column mapping and transformations
@app.post("/api/execute-migration")
async def execute_migration(request: MigrationRequest):
    """Execute data migration from source to target table with column mappings and transformations"""
    migration_pool = None
    try:
        print('=== MIGRATION DEBUG ===')
        print(f'Source Table: {request.sourceTable}')
        print(f'Target Table: {request.targetTable}')
        print(f'Column Mappings: {request.columnMappings}')
        print(f'Clear Target: {request.clearTarget}')
        print(f'Batch Size: {request.batchSize}')

        # Validate required fields
        if not request.sourceTable or not request.targetTable or not request.columnMappings:
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Source table, target table, and column mappings are required"}
            )

        # Create connection pool using provided credentials
        config = {
            "host": request.host,
            "port": int(request.port) if request.port else 1433,
            "database": request.database,
            "username": request.username,
            "password": request.password
        }

        conn_str = get_connection_string(config)
        migration_pool = pyodbc.connect(conn_str)
        print('Migration pool connected successfully')

        # Step 1: Fetch data from source table
        source_query = f"SELECT * FROM [{request.sourceTable}]"
        cursor = migration_pool.cursor()
        cursor.execute(source_query)
        source_columns = [column[0] for column in cursor.description]
        source_data = cursor.fetchall()
        cursor.close()

        print(f'Fetched {len(source_data)} rows from source table')

        if len(source_data) == 0:
            validation_summary = {"status": "skipped", "details": []}
            history_entry = {
                "id": uuid.uuid4().hex,
                "timestamp": datetime.utcnow().isoformat(),
                "sourceTable": request.sourceTable,
                "targetTable": request.targetTable,
                "sourceRows": 0,
                "rowsMigrated": 0,
                "columnMappings": len(request.columnMappings),
                "transformations": len([m for m in request.columnMappings if m.get('transform')]),
                "status": "no_data",
                "message": "No data to migrate",
                "preview": [],
                "validation": validation_summary
            }
            record_migration_history(history_entry)
            migration_pool.close()
            return {
                "success": True,
                "message": "No data to migrate",
                "rowsMigrated": 0,
                "historyId": history_entry["id"],
                "migratedData": [],
                "validation": validation_summary
            }

        # Convert source data to list of dicts
        source_rows = [dict(zip(source_columns, row)) for row in source_data]
        print(f'Sample source row: {source_rows[0]}')

        # Step 2: Transform data based on column mappings
        transformed_data = []
        for row in source_rows:
            transformed_row = {}
            for mapping in request.columnMappings:
                source_value = row.get(mapping.get('sourceColumn'))
                target_value = source_value

                # Apply transformation if specified
                transform = mapping.get('transform')
                if transform:
                    transform_type = transform.get('type')
                    if transform_type == 'uppercase':
                        target_value = str(source_value).upper() if source_value else None
                    elif transform_type == 'lowercase':
                        target_value = str(source_value).lower() if source_value else None
                    elif transform_type == 'trim':
                        target_value = str(source_value).strip() if source_value else None
                    elif transform_type == 'typecast':
                        target_type = transform.get('targetType')
                        if target_type == 'number':
                            target_value = float(source_value) if source_value else 0
                        elif target_type == 'integer':
                            target_value = int(source_value) if source_value else 0
                        elif target_type == 'string':
                            target_value = str(source_value) if source_value else ''
                        elif target_type == 'boolean':
                            target_value = bool(source_value)
                    elif transform_type == 'constant':
                        target_value = transform.get('value')
                    elif transform_type == 'substring':
                        if source_value and isinstance(source_value, str):
                            start = transform.get('start', 0)
                            length = transform.get('length')
                            target_value = source_value[start:start+length] if length else source_value[start:]
                    elif transform_type == 'split':
                        if source_value and isinstance(source_value, str):
                            delimiter = transform.get('delimiter', ' ')
                            part_index = transform.get('partIndex', 0)
                            parts = source_value.split(delimiter)
                            target_value = parts[part_index] if part_index < len(parts) else None
                    elif transform_type == 'concat':
                        # Concatenate multiple columns
                        concat_columns = transform.get('columns', [])
                        delimiter = transform.get('delimiter', '')
                        if concat_columns:
                            concat_values = []
                            for col in concat_columns:
                                col_value = row.get(col)
                                if col_value is not None:
                                    concat_values.append(str(col_value))
                            target_value = delimiter.join(concat_values) if concat_values else None
                        else:
                            target_value = source_value
                    elif transform_type == 'sort_asc':
                        # Sort is applied to the entire dataset, not individual rows
                        # This is handled separately after all transformations
                        target_value = source_value
                    elif transform_type == 'sort_desc':
                        # Sort is applied to the entire dataset, not individual rows
                        # This is handled separately after all transformations
                        target_value = source_value

                transformed_row[mapping.get('targetColumn')] = target_value
            transformed_data.append(transformed_row)

        print(f'Transformed {len(transformed_data)} rows')

        # Check if sorting is requested
        sort_mapping = None
        for mapping in request.columnMappings:
            transform = mapping.get('transform', {})
            if transform.get('type') in ['sort_asc', 'sort_desc']:
                sort_mapping = mapping
                break

        if sort_mapping:
            sort_column = sort_mapping.get('targetColumn')
            sort_type = sort_mapping.get('transform', {}).get('type')
            reverse = (sort_type == 'sort_desc')
            # Try to sort - handle numeric and string sorting
            try:
                transformed_data.sort(key=lambda x: x.get(sort_column, '') if x.get(sort_column) is not None else '', reverse=reverse)
                print(f'Sorted data by {sort_column} in {"descending" if reverse else "ascending"} order')
            except Exception as sort_error:
                print(f'Sort warning: {sort_error}')

        # Step 3: Clear target table if requested
        if request.clearTarget:
            truncate_query = f"TRUNCATE TABLE [{request.targetTable}]"
            cursor = migration_pool.cursor()
            cursor.execute(truncate_query)
            migration_pool.commit()
            cursor.close()
            print('Cleared target table')

        # Step 4: Insert transformed data into target table
        target_columns = [m.get('targetColumn') for m in request.columnMappings]
        columns_str = ', '.join([f'[{col}]' for col in target_columns])
        rows_inserted = 0

        for row in transformed_data:
            values = []
            for col in target_columns:
                value = row.get(col)
                if value is None:
                    values.append('NULL')
                elif isinstance(value, bool):
                    values.append('1' if value else '0')
                elif isinstance(value, (int, float)):
                    values.append(str(value))
                else:
                    # Escape single quotes
                    escaped = str(value).replace("'", "''")
                    values.append(f"'{escaped}'")

            values_str = ', '.join(values)
            insert_query = f"INSERT INTO [{request.targetTable}] ({columns_str}) VALUES ({values_str})"

            try:
                cursor = migration_pool.cursor()
                cursor.execute(insert_query)
                migration_pool.commit()
                cursor.close()
                rows_inserted += 1
            except Exception as insert_error:
                print(f'Error inserting row: {insert_error}')

        print(f'Inserted {rows_inserted} rows into target table')
        print('Validating data presence between source and target tables')

        validation_details = []
        if request.columnMappings:
            validation_cursor = migration_pool.cursor()
            for mapping in request.columnMappings:
                source_column = mapping.get('sourceColumn')
                target_column = mapping.get('targetColumn')

                source_has_value, source_sample, source_error = evaluate_source_column_presence(
                    source_rows, source_column
                )

                target_sample, target_error = fetch_target_column_sample(
                    validation_cursor, request.targetTable, target_column
                )

                target_has_value = False if target_error else has_significant_value(target_sample)

                validation_details.append({
                    "sourceColumn": source_column,
                    "targetColumn": target_column,
                    "sourceHasValue": source_has_value,
                    "sourceSampleValue": source_sample,
                    "sourceError": source_error,
                    "targetHasValue": target_has_value,
                    "targetSampleValue": target_sample,
                    "targetError": target_error
                })

            validation_cursor.close()

        if validation_details:
            validation_passed = all(
                detail["sourceHasValue"] and detail["targetHasValue"]
                for detail in validation_details
            )
            validation_summary = {
                "status": "passed" if validation_passed else "warning",
                "details": validation_details
            }
        else:
            validation_summary = {"status": "skipped", "details": []}

        print(f"Validation status: {validation_summary['status']}")
        print('=== END MIGRATION DEBUG ===')

        history_entry = {
            "id": uuid.uuid4().hex,
            "timestamp": datetime.utcnow().isoformat(),
            "sourceTable": request.sourceTable,
            "targetTable": request.targetTable,
            "sourceRows": len(source_data),
            "rowsMigrated": rows_inserted,
            "columnMappings": len(request.columnMappings),
            "transformations": len([m for m in request.columnMappings if m.get('transform')]),
            "status": "success",
            "message": f"Successfully migrated {rows_inserted} rows",
            "preview": transformed_data[:20],
            "validation": validation_summary
        }
        record_migration_history(history_entry)

        # Close the migration pool
        migration_pool.close()

        return {
            "success": True,
            "message": f"Successfully migrated {rows_inserted} rows",
            "sourceTable": request.sourceTable,
            "targetTable": request.targetTable,
            "sourceRows": len(source_data),
            "rowsMigrated": rows_inserted,
            "columnMappings": len(request.columnMappings),
            "transformations": len([m for m in request.columnMappings if m.get('transform')]),
            "migratedData": transformed_data[:20],
            "historyId": history_entry["id"],
            "validation": validation_summary
        }

    except Exception as e:
        print(f'Migration error: {e}')
        history_entry = {
            "id": uuid.uuid4().hex,
            "timestamp": datetime.utcnow().isoformat(),
            "sourceTable": request.sourceTable,
            "targetTable": request.targetTable,
            "sourceRows": 0,
            "rowsMigrated": 0,
            "columnMappings": len(request.columnMappings or []),
            "transformations": len([m for m in (request.columnMappings or []) if m.get('transform')]),
            "status": "error",
            "message": str(e),
            "preview": [],
            "validation": {"status": "error", "details": []}
        }
        record_migration_history(history_entry)
        if migration_pool:
            try:
                migration_pool.close()
            except:
                pass
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": str(e) or "Migration failed"}
        )

@app.get("/api/migration-history")
async def migration_history_endpoint():
    return {
        "success": True,
        "history": migration_history
    }

# ============ LLM TRANSFORM ENDPOINTS ============

def generate_transform_code(prompt: str, schema: dict, api_key: str) -> str:
    """Generate Python code for data transformation using Gemini"""
    try:
        # Ensure the GenAI SDK is available
        if not _HAS_GENAI:
            raise ValueError(
                "Google GenAI SDK not available. Install it (pip install google-generativeai) "
                "and make sure the Python environment running the server can import it."
            )

        client = genai.Client(api_key=api_key)
        
        schema_str = json.dumps(schema, indent=2)
        
        system_prompt = """
You are a data transformation expert. Your task is to generate Python code that transforms data based on user requirements.

Requirements:
1. The code must take a list of dictionaries (rows) as input
2. Apply the transformation described in the user's prompt
3. Return a list of dictionaries with transformed data
4. Only output valid Python code, no explanations
5. Use standard Python operations (no external libraries except datetime)
6. Handle edge cases like null values appropriately

Example format:
```python
def transform(rows):
    results = []
    for row in rows:
        new_row = row.copy()
        # Apply transformations
        new_row['new_column'] = ...
        results.append(new_row)
    return results
```

IMPORTANT: Only output the code block, nothing else.
"""
        
        full_prompt = f"""
{system_prompt}

Schema:
{schema_str}

Transform requirement:
{prompt}

Generate the transformation code:
```python
"""
        
        # Query available models and pick one that supports generation
        candidate_models = []
        try:
            available = client.models.list() or []
        except Exception:
            available = []

        # Normalize model entries (support dicts or objects)
        available_names = []
        for m in available:
            name = None
            supported = None
            if isinstance(m, dict):
                name = m.get('name') or m.get('model') or m.get('id')
                supported = m.get('supportedMethods') or m.get('supported_methods')
            else:
                name = getattr(m, 'name', None) or getattr(m, 'model', None)
                supported = getattr(m, 'supportedMethods', None) or getattr(m, 'supported_methods', None)

            if name:
                available_names.append(name)
                methods = []
                if supported:
                    try:
                        methods = [s.lower() for s in supported] if isinstance(supported, (list, tuple)) else [str(supported).lower()]
                    except Exception:
                        methods = []

                if any(k in mth for mth in methods for k in ('generate', 'generatecontent', 'generate_content')):
                    candidate_models.append(name)
                else:
                    # Heuristic: prefer gemini/bison models when supportedMethods not provided
                    if 'gemini' in name.lower() or 'bison' in name.lower():
                        candidate_models.append(name)

        # Fallback list if none found
        if not candidate_models:
            fallback = ['gemini-1.5-flash', 'gemini-2.0-flash-exp', 'gemini-pro', 'gemini-1.0-pro']
            # prefer ones actually present in available names
            candidate_models = [n for n in fallback if any(n.lower() in a.lower() for a in available_names)] or fallback

        response = None
        last_error = None
        for model_name in candidate_models:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=types.Content(
                        parts=[types.Part(text=full_prompt)]
                    )
                )
                break
            except Exception as e:
                last_error = e
                continue

        if response is None:
            raise ValueError(f"Failed to generate transformation: {str(last_error)}")
        
        # Extract code from response
        code = ""
        if hasattr(response, "text"):
            code = response.text
        elif isinstance(response, dict):
            # older/newer SDKs may return candidates/content/text
            candidates = response.get("candidates") or []
            if candidates and isinstance(candidates, list):
                first = candidates[0]
                code = first.get("content") or first.get("text") or ""
            else:
                code = response.get("text") or response.get("content") or ""
        else:
            # Fallback to string conversion
            try:
                code = str(response)
            except Exception:
                code = ""
        
        # Clean up code block markers if present
        if '```python' in code:
            code = code.split('```python')[1].split('```')[0]
        elif '```' in code:
            code = code.split('```')[1].split('```')[0]
        
        # Validate code is not empty
        if not code or len(code.strip()) < 10:
            raise ValueError("Generated code is too short or empty")
        
        return code.strip()
        
    except Exception as e:
        print(f"Error generating transform code: {e}")
        raise ValueError(f"Failed to generate transformation: {str(e)}")

def validate_transform_code(code: str, schema: dict) -> dict:
    """Validate generated transformation code"""
    columns = schema.get('columns', [])
    column_names = [col['name'] for col in columns]
    
    errors = []
    columns_used = []
    columns_created = []
    
    # Check for common issues
    try:
        # Try to parse the code
        compile(code, '<string>', 'exec')
        
        # Check for column references
        for col in column_names:
            if f"['{col}']" in code or f'["{col}"]' in code or f'.{col}' in code:
                columns_used.append(col)
        
        # Check for new column creation patterns
        new_col_patterns = re.findall(r"new_row\s*\[\s*['\"](\w+)['\"]\s*\]", code)
        columns_created.extend(new_col_patterns)
        
        # Check for common errors
        if 'exec(' in code or '__import__' in code:
            errors.append("Code contains potentially unsafe operations")
        
        if not any(keyword in code for keyword in ['def transform', 'for row', 'results.append']):
            errors.append("Code may not follow the expected pattern")
        
    except SyntaxError as e:
        errors.append(f"Syntax error: {str(e)}")
    
    return {
        "valid": len(errors) == 0,
        "columnsUsed": list(set(columns_used)),
        "columnsCreated": list(set(columns_created)),
        "errors": errors if errors else None
    }

def execute_transform_code(code: str, sample_data: list) -> list:
    """Execute transformation code on sample data"""
    try:
        # Create a safe execution environment with restricted builtins
        safe_builtins = {
            'isinstance': isinstance,
            'type': type,
            'len': len,
            'str': str,
            'int': int,
            'float': float,
            'bool': bool,
            'list': list,
            'dict': dict,
            'tuple': tuple,
            'set': set,
            'range': range,
            'enumerate': enumerate,
            'zip': zip,
            'map': map,
            'filter': filter,
            'abs': abs,
            'round': round,
            'sum': sum,
            'min': min,
            'max': max,
            'sorted': sorted,
            'reversed': reversed,
            'hasattr': hasattr,
            'getattr': getattr,
            'setattr': setattr,
            'delattr': delattr,
            'issubclass': issubclass,
            'isinstance': isinstance,
            'staticmethod': staticmethod,
            'classmethod': classmethod,
            'property': property,
            'True': True,
            'False': False,
            'None': None,
        }
        
        local_vars = {}
        
        # Execute the transformation code
        exec(code, {"__builtins__": safe_builtins}, local_vars)
        
        # Call the transform function if it exists
        if 'transform' in local_vars:
            transform_func = local_vars['transform']
            if callable(transform_func):
                results = transform_func(sample_data)
                return results
            else:
                raise ValueError("transform is not a function")
        else:
            raise ValueError("No transform function found in code")
            
    except Exception as e:
        print(f"Error executing transform code: {e}")
        raise ValueError(f"Execution error: {str(e)}")

# Validate API key endpoint
class ValidateApiKeyRequest(BaseModel):
    apiKey: str

@app.post("/api/validate-api-key")
async def validate_api_key(request: ValidateApiKeyRequest):
    """Validate Gemini API key"""
    
    if not request.apiKey:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "API key is required"}
        )
    
    try:
        # Ensure SDK present
        if not _HAS_GENAI:
            return JSONResponse(
                status_code=500,
                content={"success": False, "error": "GenAI SDK not installed. Run: pip install google-generativeai"}
            )

        # Configure the client with API key
        client = genai.Client(api_key=request.apiKey)
        
        # Try to list models to validate the API key
        models = client.models.list()
        
        return {
            "success": True,
            "message": "API key is valid",
            "modelsAvailable": True
        }
        
    except Exception as e:
        print(f"Error validating API key: {e}")
        return JSONResponse(
            status_code=401,
            content={"success": False, "error": f"Invalid API key: {str(e)}"}
        )

# Generate transform endpoint
@app.post("/api/generate-transform")
async def generate_transform(request: GenerateTransformRequest):
    """Generate transformation code from natural language prompt"""
    
    if not request.apiKey:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "API key is required"}
        )
    
    try:
        code = generate_transform_code(request.prompt, request.schema, request.apiKey)
        
        return {
            "success": True,
            "code": code,
            "description": "Transformation code generated successfully"
        }
        
    except Exception as e:
        print(f"Error in generate_transform: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e)}
        )

# Validate transform endpoint
@app.post("/api/validate-transform")
async def validate_transform(request: ValidateTransformRequest):
    """Validate generated transformation code"""
    try:
        result = validate_transform_code(request.code, request.schema)
        return result
    except Exception as e:
        print(f"Error in validate_transform: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e)}
        )

# Test transform endpoint
@app.post("/api/test-transform")
async def test_transform(request: TestTransformRequest):
    """Test transformation code on sample data"""
    try:
        results = execute_transform_code(request.code, request.sampleData)
        return {
            "success": True,
            "results": results,
            "rowCount": len(results)
        }
    except Exception as e:
        print(f"Error in test_transform: {e}")
        return {
            "success": False,
            "error": str(e)
        }

# Error handling middleware
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"Unhandled error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Internal server error"}
    )

if __name__ == "__main__":
    PORT = int(os.environ.get("PORT", 3003))
    print(f"Database API server running on port {PORT}")
    print(f"Health check: http://localhost:{PORT}/api/health")
    
    uvicorn.run(app, host="0.0.0.0", port=PORT)
