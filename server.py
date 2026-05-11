try:
    from google.generativeai import GenerativeModel, configure
    _HAS_GENERATIVEAI = True
except Exception:
    GenerativeModel = None
    configure = None
    _HAS_GENERATIVEAI = False
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import ast
import hashlib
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
    plan: Optional[Dict[str, Any]] = None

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

class PlanTransformRequest(BaseModel):
    apiKey: str
    prompt: str
    sourceSchema: Dict[str, Any]
    targetSchema: Optional[Dict[str, Any]] = None
    sampleData: Optional[List[Dict[str, Any]]] = None

class RunTransformPipelineRequest(BaseModel):
    code: str
    sampleData: List[Dict[str, Any]]
    schema: Dict[str, Any]
    qualityChecks: Optional[List[Any]] = None
    prompt: Optional[str] = None
    plan: Optional[Dict[str, Any]] = None

TRANSFORM_RUN_LOG_FILE = os.path.join(os.path.dirname(__file__), "transform_run_history.jsonl")
TRANSFORM_RUN_LOG_LIMIT = 200

def record_transform_run(entry: Dict[str, Any]):
    try:
        with open(TRANSFORM_RUN_LOG_FILE, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, default=str) + "\n")
    except Exception:
        pass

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
                "timestamp": datetime.now(timezone.utc).isoformat(),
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
            skip_row = False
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
                            part_index = transform.get('partIndex')
                            if part_index is None:
                                # Smart defaults for common full-name mappings
                                target_col = str(mapping.get('targetColumn') or '').lower()
                                if 'last' in target_col:
                                    part_index = 1
                                else:
                                    part_index = 0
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
                    #---------------------
                    elif transform_type == 'filter':
                        operator = transform.get('operator')
                        filter_value = transform.get('value')

                        if isinstance(source_value, (int , float)):
            
                            if operator == 'equals':
                                if source_value != float(filter_value):
                                    skip_row = True
                            elif operator == 'greater_than':
                                if source_value <= float(filter_value):
                                    skip_row = True
                            elif operator == 'less_than':
                                if source_value >= float(filter_value):
                                    skip_row = True
                        else:
                        
                            if str(source_value).strip().lower() != str(filter_value).strip().lower():
                                skip_row = True
                    #----------

                transformed_row[mapping.get('targetColumn')] = target_value
            if skip_row:
                continue
            transformed_data.append(transformed_row) 

        print(f'Transformed {len(transformed_data)} rows')

        # Aggregation logic
        aggregate_mapping = None

        for mapping in request.columnMappings:
            transform = mapping.get('transform', {})

            if transform.get('type') == 'aggregate':
                aggregate_mapping = mapping
                break

        if aggregate_mapping:
            
            aggregate_type = aggregate_mapping['transform'].get('aggregateType' , 'sum')

            group_by_column = aggregate_mapping['transform'].get('groupByColumn')

            source_column = aggregate_mapping.get('sourceColumn')
            target_column = aggregate_mapping.get('targetColumn')

            grouped_data = {}

            for row in transformed_data:
                key = row.get(group_by_column)

                if key not in grouped_data:
                    grouped_data[key] = []

                grouped_data[key].append(
                    float(row.get(target_column, 0))
                )

            aggregated_result = []

            for key, values in grouped_data.items():
                
                if aggregate_type == 'sum':
                    agg_value = sum(values)

                elif aggregate_type == 'avg':
                    agg_value = sum(values) / len(values)

                elif aggregate_type == 'count':
                    agg_value = len(values)

                elif aggregate_type == 'min':
                    agg_value = min(values)

                elif aggregate_type == 'max':
                    agg_value = max(values)

                aggregated_result.append({
                    group_by_column: key,
                    target_column: agg_value
                })

            transformed_data = aggregated_result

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
            "timestamp": datetime.now(timezone.utc).isoformat(),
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
            "timestamp": datetime.now(timezone.utc).isoformat(),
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

TRANSFORM_CHECK_TYPES = {"row_count_match", "not_null", "unique", "max_null_ratio", "min_row_count"}
BANNED_CALL_NAMES = {"eval", "exec", "open", "__import__", "compile", "input", "globals", "locals", "vars", "dir"}
BANNED_MODULES = {"os", "sys", "subprocess", "pathlib", "socket", "requests", "shutil", "importlib"}

def _call_genai(api_key: str, full_prompt: str):
    if not _HAS_GENAI:
        raise ValueError(
            "Google GenAI SDK not available. Install it (pip install google-generativeai) "
            "and make sure the Python environment running the server can import it."
        )

    client = genai.Client(api_key=api_key)
    candidate_models = []

    try:
        available = client.models.list() or []
    except Exception:
        available = []

    available_names = []
    for model in available:
        name = None
        supported = None
        if isinstance(model, dict):
            name = model.get("name") or model.get("model") or model.get("id")
            supported = model.get("supportedMethods") or model.get("supported_methods")
        else:
            name = getattr(model, "name", None) or getattr(model, "model", None)
            supported = getattr(model, "supportedMethods", None) or getattr(model, "supported_methods", None)

        if not name:
            continue

        available_names.append(name)
        methods = []
        if supported:
            try:
                methods = [s.lower() for s in supported] if isinstance(supported, (list, tuple)) else [str(supported).lower()]
            except Exception:
                methods = []

        if any(k in method for method in methods for k in ("generate", "generatecontent", "generate_content")):
            candidate_models.append(name)
        elif "gemini" in name.lower() or "bison" in name.lower():
            candidate_models.append(name)

    if not candidate_models:
        fallback = ["gemini-1.5-flash", "gemini-2.0-flash-exp", "gemini-pro", "gemini-1.0-pro"]
        candidate_models = [n for n in fallback if any(n.lower() in a.lower() for a in available_names)] or fallback

    response = None
    last_error = None
    for model_name in candidate_models:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=types.Content(parts=[types.Part(text=full_prompt)])
            )
            break
        except Exception as exc:
            last_error = exc

    if response is None:
        raise ValueError(f"Failed to generate content: {str(last_error)}")
    return response

def _extract_text_response(response: Any) -> str:
    text = ""
    if hasattr(response, "text"):
        text = response.text or ""
    elif isinstance(response, dict):
        candidates = response.get("candidates") or []
        if candidates and isinstance(candidates, list):
            first = candidates[0]
            text = first.get("content") or first.get("text") or ""
        else:
            text = response.get("text") or response.get("content") or ""
    else:
        text = str(response) if response is not None else ""
    return text.strip()

def _strip_code_fences(text: str) -> str:
    if "```python" in text:
        return text.split("```python", 1)[1].split("```", 1)[0].strip()
    if "```" in text:
        return text.split("```", 1)[1].split("```", 1)[0].strip()
    return text.strip()

def _extract_json_object(text: str) -> Dict[str, Any]:
    cleaned = text.strip()
    if "```json" in cleaned:
        cleaned = cleaned.split("```json", 1)[1].split("```", 1)[0].strip()
    elif "```" in cleaned:
        cleaned = cleaned.split("```", 1)[1].split("```", 1)[0].strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass

    match = re.search(r"\{[\s\S]*\}", cleaned)
    if match:
        parsed = json.loads(match.group(0))
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("Model response was not valid JSON")

def _default_quality_checks(rows: List[Dict[str, Any]], schema: Dict[str, Any]) -> List[Dict[str, Any]]:
    checks = [{"type": "row_count_match"}]
    column_names = [c.get("name") for c in (schema.get("columns") or []) if c.get("name")]
    candidate_columns = []
    for col in column_names:
        if any((row.get(col) is not None and str(row.get(col)).strip() != "") for row in rows):
            candidate_columns.append(col)
        if len(candidate_columns) >= 2:
            break
    for col in candidate_columns:
        checks.append({"type": "not_null", "column": col})
    return checks

def generate_transform_plan(
    prompt: str,
    source_schema: Dict[str, Any],
    target_schema: Optional[Dict[str, Any]],
    sample_data: Optional[List[Dict[str, Any]]],
    api_key: str,
) -> Dict[str, Any]:
    sample_preview = (sample_data or [])[:5]
    system_prompt = f"""
You are an ETL planner. Return only valid JSON with this exact shape:
{{
  "operations": [{{"id":"op_1","type":"<verb>","description":"...","sourceColumns":["..."],"targetColumns":["..."]}}],
  "assumptions": ["..."],
  "qualityChecks": [{{"type":"row_count_match"}},{{"type":"not_null","column":"id"}},{{"type":"unique","column":"email"}}]
}}

Rules:
- Keep operations deterministic and implementation-ready.
- qualityChecks must use only: row_count_match, not_null, unique, max_null_ratio, min_row_count.
- Use sourceColumns/targetColumns as arrays (can be empty).
- No markdown.
"""
    full_prompt = f"""{system_prompt}

Source schema:
{json.dumps(source_schema, indent=2)}

Target schema:
{json.dumps(target_schema or {}, indent=2)}

Sample rows:
{json.dumps(sample_preview, indent=2)}

User requirement:
{prompt}
"""
    response = _call_genai(api_key, full_prompt)
    parsed = _extract_json_object(_extract_text_response(response))

    operations = parsed.get("operations") if isinstance(parsed.get("operations"), list) else []
    assumptions = parsed.get("assumptions") if isinstance(parsed.get("assumptions"), list) else []
    quality_checks = parsed.get("qualityChecks") if isinstance(parsed.get("qualityChecks"), list) else []

    normalized_checks = normalize_quality_checks(quality_checks)
    if not normalized_checks:
        normalized_checks = _default_quality_checks(sample_data or [], source_schema)

    return {
        "operations": operations,
        "assumptions": assumptions,
        "qualityChecks": normalized_checks
    }

def generate_transform_code(prompt: str, schema: Dict[str, Any], api_key: str, plan: Optional[Dict[str, Any]] = None) -> str:
    """Generate Python code for data transformation using Gemini."""
    schema_str = json.dumps(schema, indent=2)
    plan_str = json.dumps(plan or {}, indent=2)

    system_prompt = f"""
You are a data transformation expert. Generate ONLY valid Python code.

Output contract:
1. Must define `transform(rows)` that returns a list[dict].
2. Should define `validate(before_rows, after_rows)` returning a dict with keys: valid (bool), errors (list[str]), metrics (dict).
3. No imports. Use only core Python and provided `datetime`.
4. Handle nulls safely.

Context schema:
{schema_str}

Plan context:
{plan_str}

User requirement:
{prompt}
"""
    response = _call_genai(api_key, system_prompt)
    code = _strip_code_fences(_extract_text_response(response))
    if not code or len(code) < 20:
        raise ValueError("Generated code is too short or empty")
    return code

def _call_name(node: ast.Call) -> str:
    if isinstance(node.func, ast.Name):
        return node.func.id
    if isinstance(node.func, ast.Attribute):
        return node.func.attr
    return ""

def static_code_safety_check(code: str) -> List[str]:
    errors: List[str] = []
    if len(code) > 50000:
        errors.append("Code is too large to execute safely")
        return errors

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return [f"Syntax error: {str(exc)}"]

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for n in node.names:
                module_name = (n.name or "").split(".")[0]
                if module_name in BANNED_MODULES:
                    errors.append(f"Import of module '{module_name}' is not allowed")
            errors.append("Import statements are not allowed")
        elif isinstance(node, ast.ImportFrom):
            module_name = ((node.module or "").split(".")[0]) if node.module else ""
            if module_name in BANNED_MODULES:
                errors.append(f"Import from module '{module_name}' is not allowed")
            errors.append("Import statements are not allowed")
        elif isinstance(node, ast.Call):
            call_name = _call_name(node)
            if call_name in BANNED_CALL_NAMES:
                errors.append(f"Call to '{call_name}' is not allowed")
        elif isinstance(node, ast.Attribute):
            if node.attr.startswith("__"):
                errors.append("Dunder attribute access is not allowed")
        elif isinstance(node, ast.Name):
            if node.id.startswith("__"):
                errors.append("Dunder names are not allowed")

    # Deduplicate while preserving order
    deduped = []
    seen = set()
    for err in errors:
        if err not in seen:
            deduped.append(err)
            seen.add(err)
    return deduped

def validate_transform_code(code: str, schema: Dict[str, Any]) -> Dict[str, Any]:
    """Validate generated transformation code."""
    columns = schema.get("columns", [])
    column_names = [col.get("name") for col in columns if isinstance(col, dict) and col.get("name")]
    errors: List[str] = []
    warnings: List[str] = []
    columns_used: List[str] = []
    columns_created: List[str] = []

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return {
            "valid": False,
            "columnsUsed": [],
            "columnsCreated": [],
            "errors": [f"Syntax error: {str(exc)}"],
            "warnings": None
        }

    safety_errors = static_code_safety_check(code)
    errors.extend(safety_errors)

    function_names = [node.name for node in tree.body if isinstance(node, ast.FunctionDef)]
    if "transform" not in function_names:
        errors.append("Missing required function: transform(rows)")
    if "validate" not in function_names:
        warnings.append("Missing optional function: validate(before_rows, after_rows)")

    for col in column_names:
        if f"['{col}']" in code or f'["{col}"]' in code or f"get('{col}'" in code or f'get("{col}"' in code:
            columns_used.append(col)

    creation_patterns = [
        r"new_row\s*\[\s*['\"](\w+)['\"]\s*\]",
        r"out_row\s*\[\s*['\"](\w+)['\"]\s*\]",
        r"result_row\s*\[\s*['\"](\w+)['\"]\s*\]",
    ]
    for pattern in creation_patterns:
        columns_created.extend(re.findall(pattern, code))

    return {
        "valid": len(errors) == 0,
        "columnsUsed": sorted(list(set(columns_used))),
        "columnsCreated": sorted(list(set(columns_created))),
        "errors": errors if errors else None,
        "warnings": warnings if warnings else None
    }

def normalize_quality_checks(checks: Optional[List[Any]]) -> List[Dict[str, Any]]:
    normalized: List[Dict[str, Any]] = []
    for item in checks or []:
        if isinstance(item, str):
            if ":" in item:
                check_type, col = item.split(":", 1)
                check_type = check_type.strip()
                col = col.strip()
                if check_type in TRANSFORM_CHECK_TYPES:
                    normalized.append({"type": check_type, "column": col})
            elif item.strip() in TRANSFORM_CHECK_TYPES:
                normalized.append({"type": item.strip()})
        elif isinstance(item, dict):
            check_type = str(item.get("type", "")).strip()
            if check_type in TRANSFORM_CHECK_TYPES:
                normalized.append(item)
    return normalized

def execute_transform_module(code: str, sample_data: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], Optional[Dict[str, Any]]]:
    safety_errors = static_code_safety_check(code)
    if safety_errors:
        raise ValueError("Safety validation failed: " + "; ".join(safety_errors))

    safe_builtins = {
        "isinstance": isinstance,
        "type": type,
        "len": len,
        "str": str,
        "int": int,
        "float": float,
        "bool": bool,
        "list": list,
        "dict": dict,
        "tuple": tuple,
        "set": set,
        "range": range,
        "enumerate": enumerate,
        "zip": zip,
        "map": map,
        "filter": filter,
        "abs": abs,
        "round": round,
        "sum": sum,
        "min": min,
        "max": max,
        "sorted": sorted,
        "reversed": reversed,
        "all": all,
        "any": any,
        "True": True,
        "False": False,
        "None": None,
    }

    local_vars: Dict[str, Any] = {}
    exec(code, {"__builtins__": safe_builtins, "datetime": datetime}, local_vars)

    transform_func = local_vars.get("transform")
    if not callable(transform_func):
        raise ValueError("No callable transform(rows) function found in code")

    results = transform_func(sample_data)
    if not isinstance(results, list):
        raise ValueError("transform(rows) must return a list of dictionaries")

    validate_summary = None
    validate_func = local_vars.get("validate")
    if callable(validate_func):
        try:
            validate_summary = validate_func(sample_data, results)
        except Exception as exc:
            validate_summary = {"valid": False, "errors": [f"validate() failed: {str(exc)}"], "metrics": {}}
    return results, validate_summary

def execute_transform_code(code: str, sample_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Execute transformation code on sample data."""
    try:
        results, _ = execute_transform_module(code, sample_data)
        return results
    except Exception as e:
        print(f"Error executing transform code: {e}")
        raise ValueError(f"Execution error: {str(e)}")

def run_quality_checks(before_rows: List[Dict[str, Any]], after_rows: List[Dict[str, Any]], checks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    outcomes: List[Dict[str, Any]] = []
    for idx, check in enumerate(checks):
        check_type = check.get("type")
        column = check.get("column")
        threshold = check.get("threshold")
        result = {
            "id": check.get("id") or f"check_{idx + 1}",
            "type": check_type,
            "column": column,
            "status": "pass",
            "message": "",
            "details": {}
        }

        if check_type == "row_count_match":
            before_count = len(before_rows)
            after_count = len(after_rows)
            passed = before_count == after_count
            result["status"] = "pass" if passed else "fail"
            result["message"] = f"Row count before={before_count}, after={after_count}"
            result["details"] = {"before": before_count, "after": after_count}
        elif check_type == "not_null":
            if not column:
                result["status"] = "fail"
                result["message"] = "Column is required for not_null check"
            else:
                null_count = sum(1 for row in after_rows if row.get(column) is None or str(row.get(column)).strip() == "")
                passed = null_count == 0
                result["status"] = "pass" if passed else "fail"
                result["message"] = f"{column} null/empty count={null_count}"
                result["details"] = {"nullCount": null_count, "rowCount": len(after_rows)}
        elif check_type == "unique":
            if not column:
                result["status"] = "fail"
                result["message"] = "Column is required for unique check"
            else:
                values = [row.get(column) for row in after_rows if row.get(column) is not None]
                passed = len(values) == len(set(values))
                result["status"] = "pass" if passed else "fail"
                result["message"] = f"{column} unique={passed}"
                result["details"] = {"distinct": len(set(values)), "count": len(values)}
        elif check_type == "max_null_ratio":
            if not column:
                result["status"] = "fail"
                result["message"] = "Column is required for max_null_ratio check"
            else:
                limit = float(threshold) if threshold is not None else 0.2
                total = len(after_rows)
                null_count = sum(1 for row in after_rows if row.get(column) is None or str(row.get(column)).strip() == "")
                ratio = (null_count / total) if total > 0 else 0.0
                passed = ratio <= limit
                result["status"] = "pass" if passed else "fail"
                result["message"] = f"{column} null ratio={ratio:.3f}, limit={limit:.3f}"
                result["details"] = {"ratio": ratio, "limit": limit, "nullCount": null_count, "rowCount": total}
        elif check_type == "min_row_count":
            min_rows = int(threshold) if threshold is not None else 1
            after_count = len(after_rows)
            passed = after_count >= min_rows
            result["status"] = "pass" if passed else "fail"
            result["message"] = f"Row count={after_count}, minimum required={min_rows}"
            result["details"] = {"rowCount": after_count, "minimum": min_rows}
        else:
            result["status"] = "fail"
            result["message"] = f"Unknown check type: {check_type}"

        outcomes.append(result)
    return outcomes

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
@app.post("/api/plan-transform")
async def plan_transform(request: PlanTransformRequest):
    """Build a structured ETL transformation plan from prompt + schema context."""
    if not request.apiKey:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": "API key is required"}
        )

    try:
        plan = generate_transform_plan(
            prompt=request.prompt,
            source_schema=request.sourceSchema,
            target_schema=request.targetSchema,
            sample_data=request.sampleData,
            api_key=request.apiKey
        )
        return {
            "success": True,
            "plan": plan
        }
    except Exception as e:
        print(f"Error in plan_transform: {e}")
        raise HTTPException(
            status_code=500,
            detail={"success": False, "error": str(e)}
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
        code = generate_transform_code(request.prompt, request.schema, request.apiKey, request.plan)
        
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
        results, validate_summary = execute_transform_module(request.code, request.sampleData)
        return {
            "success": True,
            "results": results,
            "rowCount": len(results),
            "customValidation": validate_summary
        }
    except Exception as e:
        print(f"Error in test_transform: {e}")
        return {
            "success": False,
            "error": str(e)
        }

@app.post("/api/run-transform-pipeline")
async def run_transform_pipeline(request: RunTransformPipelineRequest):
    """Run transform with validation gate and quality checks."""
    run_id = uuid.uuid4().hex
    started_at = datetime.now(timezone.utc).isoformat()
    code_hash = hashlib.sha256((request.code or "").encode("utf-8")).hexdigest()

    validation = validate_transform_code(request.code, request.schema)
    if not validation.get("valid"):
        failed_rules = [{"id": "static_validation", "message": msg} for msg in (validation.get("errors") or [])]
        entry = {
            "runId": run_id,
            "timestamp": started_at,
            "prompt": request.prompt,
            "plan": request.plan or {},
            "codeHash": code_hash,
            "rowIn": len(request.sampleData or []),
            "rowOut": 0,
            "status": "fail",
            "failedRules": failed_rules,
            "error": "Static validation failed"
        }
        record_transform_run(entry)
        return {
            "success": True,
            "runId": run_id,
            "status": "fail",
            "validation": validation,
            "failedRules": failed_rules,
            "passedChecks": [],
            "preview": []
        }

    try:
        results, custom_validation = execute_transform_module(request.code, request.sampleData)
        checks = normalize_quality_checks(request.qualityChecks)
        if not checks:
            checks = _default_quality_checks(request.sampleData or [], request.schema)

        check_results = run_quality_checks(request.sampleData or [], results, checks)
        failed_checks = [c for c in check_results if c.get("status") != "pass"]
        passed_checks = [c for c in check_results if c.get("status") == "pass"]

        if isinstance(custom_validation, dict):
            if custom_validation.get("valid") is False:
                failed_checks.append({
                    "id": "custom_validate",
                    "type": "custom_validate",
                    "column": None,
                    "status": "fail",
                    "message": "; ".join(custom_validation.get("errors") or ["validate() returned invalid"]),
                    "details": custom_validation.get("metrics") or {}
                })
            else:
                passed_checks.append({
                    "id": "custom_validate",
                    "type": "custom_validate",
                    "column": None,
                    "status": "pass",
                    "message": "validate() passed",
                    "details": custom_validation.get("metrics") or {}
                })

        status = "pass" if len(failed_checks) == 0 else "fail"
        entry = {
            "runId": run_id,
            "timestamp": started_at,
            "prompt": request.prompt,
            "plan": request.plan or {},
            "codeHash": code_hash,
            "rowIn": len(request.sampleData or []),
            "rowOut": len(results or []),
            "status": status,
            "failedRules": failed_checks,
            "qualityChecks": checks,
            "checksPassed": len(passed_checks),
            "checksFailed": len(failed_checks),
            "error": None
        }
        record_transform_run(entry)

        return {
            "success": True,
            "runId": run_id,
            "status": status,
            "validation": validation,
            "passedChecks": passed_checks,
            "failedRules": failed_checks,
            "qualityChecks": checks,
            "preview": results[:20],
            "results": results,
            "rowCount": len(results),
            "customValidation": custom_validation
        }
    except Exception as e:
        record_transform_run({
            "runId": run_id,
            "timestamp": started_at,
            "prompt": request.prompt,
            "plan": request.plan or {},
            "codeHash": code_hash,
            "rowIn": len(request.sampleData or []),
            "rowOut": 0,
            "status": "error",
            "failedRules": [],
            "error": str(e)
        })
        return {
            "success": False,
            "runId": run_id,
            "status": "error",
            "error": str(e),
            "preview": []
        }

@app.get("/api/transform-run-history")
async def transform_run_history():
    """Return recent transform pipeline runs from local JSONL log."""
    if not os.path.exists(TRANSFORM_RUN_LOG_FILE):
        return {"success": True, "history": []}

    try:
        with open(TRANSFORM_RUN_LOG_FILE, "r", encoding="utf-8") as f:
            lines = f.readlines()
        entries = []
        for line in reversed(lines[-TRANSFORM_RUN_LOG_LIMIT:]):
            line = line.strip()
            if not line:
                continue
            try:
                entries.append(json.loads(line))
            except Exception:
                continue
        return {"success": True, "history": entries}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})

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
