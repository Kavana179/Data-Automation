import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowLeft, Play, TestTube } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";
import { useToast } from "@/hooks/use-toast";
import { tryCustomerIdComparison } from "@/lib/comparison";

const TestLabQueryBuilder = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { sourceConnection, targetConnection, setSourceQueryResults, setTargetQueryResults, setTestLabQueryResults, addTestReport, project, module } = useDatabase();

  const operation = searchParams.get('operation') || '';

  const [tables, setTables] = useState<string[]>([]);
  const [columns, setColumns] = useState<{ name: string; type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDatabase, setSelectedDatabase] = useState<'source' | 'target'>('source');

  // Query parameters
  const [selectedTable, setSelectedTable] = useState('');
  const [selectedColumn, setSelectedColumn] = useState('ALL');
  const [filterValue, setFilterValue] = useState('');
  const [whereOperator, setWhereOperator] = useState('=');
  const [joinTable, setJoinTable] = useState('');
  const [joinColumns, setJoinColumns] = useState<{ name: string; type: string }[]>([]);
  const [joinColumn1, setJoinColumn1] = useState('');
  const [joinColumn2, setJoinColumn2] = useState('');
  const [joinType, setJoinType] = useState('INNER');
  const [groupByColumn, setGroupByColumn] = useState('');
  const [havingColumn, setHavingColumn] = useState('');
  const [havingOperator, setHavingOperator] = useState('=');
  const [havingValue, setHavingValue] = useState('');
  const [orderByColumn, setOrderByColumn] = useState('');
  const [orderDirection, setOrderDirection] = useState('ASC');
  const [minMaxOperation, setMinMaxOperation] = useState<'MIN' | 'MAX'>('MIN');

  useEffect(() => {
    if (operation === 'max') {
      setMinMaxOperation('MAX');
    } else {
      setMinMaxOperation('MIN');
    }
  }, [operation]);

  // Query execution results
  const [queryResults, setQueryResults] = useState<{
    query: string;
    columns: string[];
    data: any[];
    rowCount: number;
    rowsAffected: number;
  } | null>(null);
  const [executing, setExecuting] = useState(false);

  // Comparison results for test lab
  const [comparisonResults, setComparisonResults] = useState<{
    sourceResult: any;
    targetResult: any;
    status: 'PASS' | 'FAIL';
    executionTimestamp: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    const fetchTables = async () => {
      const connection = selectedDatabase === 'source' ? sourceConnection : targetConnection;

      if (!connection) {
        const route = selectedDatabase === 'source' ? '/source' : '/target';
        navigate(route);
        return;
      }

      setLoading(true);
      try {
        const tableList = await databaseService.getTables(connection);
        setTables(tableList);
        // Reset columns when switching databases
        setColumns([]);
        setSelectedTable('');
        // Auto-select first table for AVG operation
        if (operation === 'avg' && tableList.length > 0) {
          setSelectedTable(tableList[0]);
        }
        // Auto-select first table for COUNT operation
        if (operation === 'count' && tableList.length > 0) {
          setSelectedTable(tableList[0]);
        }
        // Reset selectedColumn to 'ALL' for distinct operation
        if (operation === 'distinct') {
          setSelectedColumn('ALL');
        }
      } catch (error) {
        console.error('Failed to fetch tables:', error);
        toast({
          title: "Error",
          description: "Failed to fetch tables from database",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchTables();
  }, [selectedDatabase, sourceConnection, targetConnection, navigate, toast, operation]);

  useEffect(() => {
    const fetchColumns = async () => {
      if (!selectedTable) return;

      const connection = selectedDatabase === 'source' ? sourceConnection : targetConnection;
      if (!connection) return;

      try {
        const tableData = await databaseService.getTableData(connection, selectedTable, 1);
        setColumns(tableData.columns);
      } catch (error) {
        console.error('Failed to fetch columns:', error);
        toast({
          title: "Error",
          description: "Failed to fetch table columns",
          variant: "destructive",
        });
      }
    };

    fetchColumns();
  }, [selectedTable, selectedDatabase, sourceConnection, targetConnection, toast]);

  // Auto-select first numeric column for mathematical operations (but not for count)
  useEffect(() => {
    if (['sum', 'avg', 'min', 'max'].includes(operation) && columns.length > 0 && !selectedColumn) {
      const numericTypes = [
        'int', 'integer', 'bigint', 'smallint', 'tinyint',
        'decimal', 'numeric', 'float', 'real', 'double precision', 'double',
        'money', 'smallmoney', 'serial', 'bigserial'
      ];
      const firstNumericColumn = columns.find(col =>
        col.type && numericTypes.some(type => col.type.toLowerCase().includes(type.toLowerCase()))
      );
      if (firstNumericColumn) {
        setSelectedColumn(firstNumericColumn.name);
      }
    }
  }, [operation, columns, selectedColumn]);

  useEffect(() => {
    const fetchJoinColumns = async () => {
      if (!joinTable) return;

      const connection = selectedDatabase === 'source' ? sourceConnection : targetConnection;
      if (!connection) return;

      try {
        const tableData = await databaseService.getTableData(connection, joinTable, 1);
        setJoinColumns(tableData.columns);
      } catch (error) {
        console.error('Failed to fetch join table columns:', error);
        toast({
          title: "Error",
          description: "Failed to fetch join table columns",
          variant: "destructive",
        });
      }
    };

    fetchJoinColumns();
  }, [joinTable, selectedDatabase, sourceConnection, targetConnection, toast]);

  const generateQuery = () => {
    switch (operation) {
      case 'all':
        return selectedTable ? `SELECT * FROM ${selectedTable}` : '';

      case 'distinct':
        return selectedTable ? (selectedColumn === 'ALL' ? `SELECT DISTINCT * FROM ${selectedTable}` : `SELECT DISTINCT ${selectedColumn} FROM ${selectedTable}`) : '';

      case 'where':
        if (!selectedTable || !selectedColumn || !filterValue) return '';
        let whereClause = '';
        if (whereOperator === 'IN') {
          const values = filterValue.split(',').map(v => `'${v.trim()}'`).join(', ');
          whereClause = `${selectedColumn} IN (${values})`;
        } else if (whereOperator === 'LIKE') {
          whereClause = `${selectedColumn} LIKE '${filterValue}'`;
        } else {
          whereClause = `${selectedColumn} ${whereOperator} '${filterValue}'`;
        }
        return `SELECT * FROM ${selectedTable} WHERE ${whereClause}`;

      case 'join':
        if (!selectedTable || !joinTable || !joinColumn1 || !joinColumn2) return '';
        return `SELECT * FROM ${selectedTable} ${joinType} JOIN ${joinTable} ON ${selectedTable}.${joinColumn1} = ${joinTable}.${joinColumn2}`;

      case 'groupby':
        if (!selectedTable || !groupByColumn) return '';
        return `SELECT ${groupByColumn}, COUNT(*) FROM ${selectedTable} GROUP BY ${groupByColumn}`;

      case 'having':
        if (!selectedTable || !havingColumn || !havingValue) return '';
        let havingClause = '';
        if (havingOperator === 'IN') {
          const values = havingValue.split(',').map(v => `'${v.trim()}'`).join(', ');
          havingClause = `${havingColumn} IN (${values})`;
        } else if (havingOperator === 'LIKE') {
          havingClause = `${havingColumn} LIKE '${havingValue}'`;
        } else {
          havingClause = `${havingColumn} ${havingOperator} '${havingValue}'`;
        }
        return `SELECT ${havingColumn}, COUNT(*) FROM ${selectedTable} GROUP BY ${havingColumn} HAVING ${havingClause}`;

      case 'orderby':
        if (!selectedTable || !orderByColumn) return '';
        return `SELECT * FROM ${selectedTable} ORDER BY ${orderByColumn} ${orderDirection}`;

      case 'count':
        return selectedTable ? `SELECT COUNT(*) FROM ${selectedTable}` : '';

      case 'sum':
        if (!selectedTable || !selectedColumn) return '';
        return `SELECT SUM(${selectedColumn}) FROM ${selectedTable}`;

      case 'avg':
        if (!selectedTable || !selectedColumn) return '';
        return `SELECT AVG(${selectedColumn}) FROM ${selectedTable}`;

      case 'min':
        if (!selectedTable || !selectedColumn) return '';
        return `SELECT MIN(${selectedColumn}) FROM ${selectedTable}`;

      case 'max':
        if (!selectedTable || !selectedColumn) return '';
        return `SELECT MAX(${selectedColumn}) FROM ${selectedTable}`;

      case 'concat':
        if (!selectedTable || columns.length < 2) return '';
        return `SELECT CONCAT(${columns.slice(0, 2).join(', ')}) FROM ${selectedTable}`;

      default:
        return '';
    }
  };

  const query = generateQuery();

  // Filter columns based on operation
  const getFilteredColumns = () => {
    if (['sum', 'avg', 'min', 'max', 'count'].includes(operation)) {
      // Only show numeric columns for mathematical operations and count
      const numericTypes = [
        'int', 'integer', 'bigint', 'smallint', 'tinyint',
        'decimal', 'numeric', 'float', 'real', 'double precision', 'double',
        'money', 'smallmoney', 'serial', 'bigserial'
      ];
      const filtered = columns.filter(col => col.type && numericTypes.some(type => col.type.toLowerCase().includes(type.toLowerCase())));
      // If no numeric columns found, show all columns as fallback
      return filtered.length > 0 ? filtered : columns;
    }
    return columns;
  };

  const filteredColumns = getFilteredColumns();

  const handleExecute = async () => {
    if (!query) return;

    const connection = selectedDatabase === 'source' ? sourceConnection : targetConnection;
    if (!connection) return;

    setExecuting(true);
    setQueryResults(null);

    try {
      const results = await databaseService.executeQuery(connection, query);
      setQueryResults(results);

      // Store results in the appropriate context based on which database was used
      if (selectedDatabase === 'source') {
        setSourceQueryResults(results.data);
      } else {
        setTargetQueryResults(results.data);
      }

      toast({
        title: "Query Executed Successfully",
        description: `Returned ${results.rowCount} rows from ${selectedDatabase} database`,
      });
    } catch (error) {
      console.error('Query execution failed:', error);
      toast({
        title: "Query Execution Failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setExecuting(false);
    }
  };

  const handleCompareExecute = async () => {
    if (!query) return;

    if (!sourceConnection || !targetConnection) {
      toast({
        title: "Connection Error",
        description: "Both source and target databases must be connected for comparison",
        variant: "destructive",
      });
      return;
    }

    setExecuting(true);
    setComparisonResults(null);

    try {
      // Execute on source database
      const sourceResults = await databaseService.executeQuery(sourceConnection, query);
      setSourceQueryResults(sourceResults.data);

      // Execute on target database
      const targetResults = await databaseService.executeQuery(targetConnection, query);
      setTargetQueryResults(targetResults.data);

      // Store results in temp tables
      await storeResultsInTempTable('source', sourceResults);
      await storeResultsInTempTable('target', targetResults);

      // Compare results
      const comparison = compareResults(sourceResults, targetResults);

      setComparisonResults(comparison);
      setTestLabQueryResults([comparison]);

      // Add to test reports
      addTestReport({
        testName: `TestLab ${operation.toUpperCase()} Comparison`,
        projectName: project || 'Test Lab',
        moduleName: module || 'Test Lab',
        operation: operation.toUpperCase(),
        sqlExecuted: query,
        sourceResult: comparison.sourceResult,
        targetResult: comparison.targetResult,
        status: comparison.status,
        executionTimestamp: comparison.executionTimestamp,
        errorLog: comparison.error,
      });

      toast({
        title: "Comparison Completed",
        description: `Source: ${sourceResults.rowCount} rows, Target: ${targetResults.rowCount} rows - ${comparison.status}`,
      });
    } catch (error) {
      console.error('Comparison execution failed:', error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
      setComparisonResults({
        sourceResult: null,
        targetResult: null,
        status: 'FAIL',
        executionTimestamp: new Date().toISOString(),
        error: errorMessage,
      });
      toast({
        title: "Comparison Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setExecuting(false);
    }
  };

  const storeResultsInTempTable = async (database: 'source' | 'target', results: any) => {
    const connection = database === 'source' ? sourceConnection : targetConnection;
    if (!connection) return;

    try {
      // Create temp table name
      const tempTableName = `temp_result_${database}_${Date.now()}`;

      // Create temp table with result_json column
      const createTableQuery = `
        CREATE TEMPORARY TABLE ${tempTableName} (
          id SERIAL PRIMARY KEY,
          result_json JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      await databaseService.executeQuery(connection, createTableQuery);

      // Insert results as JSON
      const insertQuery = `
        INSERT INTO ${tempTableName} (result_json)
        VALUES ($1)
      `;

      // For aggregate queries, store the single result value
      if (results.data.length === 1 && Object.keys(results.data[0]).length === 1) {
        const value = Object.values(results.data[0])[0];
        await databaseService.executeQuery(connection, insertQuery.replace('$1', `'${JSON.stringify({ result: value })}'`));
      } else {
        // For multi-row results, store as array
        await databaseService.executeQuery(connection, insertQuery.replace('$1', `'${JSON.stringify(results.data)}'`));
      }

      console.log(`Results stored in temp table: ${tempTableName}`);
    } catch (error) {
      console.error(`Failed to store results in temp table for ${database}:`, error);
      // Don't throw error here as it's not critical for the comparison
    }
  };

  const compareResults = (sourceResults: any, targetResults: any) => {
    const timestamp = new Date().toISOString();
    const customerComparison = tryCustomerIdComparison(sourceResults?.data ?? [], targetResults?.data ?? []);
    if (customerComparison) {
      return {
        sourceResult: sourceResults.data,
        targetResult: targetResults.data,
        status: customerComparison.status,
        executionTimestamp: timestamp,
        error: undefined
      };
    }

    try {
      // For aggregate queries (single row, single column)
      if (sourceResults.data.length === 1 && targetResults.data.length === 1 &&
          Object.keys(sourceResults.data[0]).length === 1 && Object.keys(targetResults.data[0]).length === 1) {

        const sourceValue = Object.values(sourceResults.data[0])[0];
        const targetValue = Object.values(targetResults.data[0])[0];

        const status = JSON.stringify(sourceValue) === JSON.stringify(targetValue) ? 'PASS' : 'FAIL';

        return {
          sourceResult: sourceValue,
          targetResult: targetValue,
          status: status as 'PASS' | 'FAIL',
          executionTimestamp: timestamp,
        };
      }

      // For multi-row results, compare row counts and data
      if (sourceResults.rowCount !== targetResults.rowCount) {
        return {
          sourceResult: sourceResults.rowCount,
          targetResult: targetResults.rowCount,
          status: 'FAIL' as const,
          executionTimestamp: timestamp,
          error: 'Row count mismatch',
        };
      }

      // Compare data arrays
      const sourceData = JSON.stringify(sourceResults.data);
      const targetData = JSON.stringify(targetResults.data);

      const status = sourceData === targetData ? 'PASS' : 'FAIL';

      return {
        sourceResult: sourceResults.data,
        targetResult: targetResults.data,
        status: status as 'PASS' | 'FAIL',
        executionTimestamp: timestamp,
      };

    } catch (error) {
      return {
        sourceResult: null,
        targetResult: null,
        status: 'FAIL' as const,
        executionTimestamp: timestamp,
        error: error instanceof Error ? error.message : 'Comparison failed',
      };
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <TestTube className="h-8 w-8 text-orange-600" />
            <h1 className="text-3xl font-bold text-foreground">Test Lab - {operation.toUpperCase()}</h1>
          </div>
          <p className="text-muted-foreground">
            Build and test your {operation} query in the test lab environment.
          </p>
        </div>

        {/* Query Builder */}
        <Card className="p-6 mb-6">
          <div className="space-y-6">
            {/* Database Selection */}
            <div className="space-y-2">
              <Label htmlFor="database">Select Database</Label>
              <Select value={selectedDatabase} onValueChange={(value: 'source' | 'target') => setSelectedDatabase(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose database" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem key="source" value="source">
                    Source Database {sourceConnection ? `(${sourceConnection.database})` : '(Not Connected)'}
                  </SelectItem>
                  <SelectItem key="target" value="target">
                    Target Database {targetConnection ? `(${targetConnection.database})` : '(Not Connected)'}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Table Selection */}
            <div className="space-y-2">
              <Label htmlFor="table">Select Table</Label>
              <Select value={selectedTable} onValueChange={setSelectedTable}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a table" />
                </SelectTrigger>
                <SelectContent>
                  {tables.map((table) => (
                    <SelectItem key={`table-${table}`} value={table}>{table}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Operation-specific fields */}
            {operation === 'where' && selectedTable && (
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="column">Column</Label>
                  <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose column" />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col, index) => (
                        <SelectItem key={`where-col-${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="operator">Operator</Label>
                  <Select value={whereOperator} onValueChange={setWhereOperator}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose operator" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem key="=" value="=">=</SelectItem>
                      <SelectItem key="<" value="<">{ '<' }</SelectItem>
                      <SelectItem key=">" value=">">{ '>' }</SelectItem>
                      <SelectItem key="LIKE" value="LIKE">LIKE</SelectItem>
                      <SelectItem key="IN" value="IN">IN</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="value">Value</Label>
                  <Input
                    id="value"
                    placeholder={whereOperator === 'IN' ? "Enter comma-separated values" : "Enter filter value"}
                    value={filterValue}
                    onChange={(e) => setFilterValue(e.target.value)}
                  />
                </div>
              </div>
            )}

            {operation === 'join' && selectedTable && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="joinType">Join Type</Label>
                    <Select value={joinType} onValueChange={setJoinType}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose join type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INNER">INNER JOIN</SelectItem>
                        <SelectItem value="LEFT">LEFT JOIN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="joinTable">Join Table</Label>
                    <Select value={joinTable} onValueChange={setJoinTable}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose table to join" />
                      </SelectTrigger>
                      <SelectContent>
                        {tables.filter(t => t !== selectedTable).map((table) => (
                          <SelectItem key={`join-table-${table}`} value={table}>{table}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{selectedTable} Column</Label>
                    <Select value={joinColumn1} onValueChange={setJoinColumn1}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose column" />
                      </SelectTrigger>
                      <SelectContent>
                        {columns.map((col, index) => (
                          <SelectItem key={`join-col1-${col.name}-${index}`} value={col.name}>{col.name} ({col.type})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{joinTable} Column</Label>
                    <Select value={joinColumn2} onValueChange={setJoinColumn2}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose column" />
                      </SelectTrigger>
                      <SelectContent>
                        {joinColumns.map((col, index) => (
                          <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {(operation === 'groupby' || operation === 'sum' || operation === 'avg') && selectedTable && (
              <div className="space-y-2">
                <Label htmlFor="column">Column</Label>
                <Select value={operation === 'groupby' ? groupByColumn : selectedColumn} onValueChange={operation === 'groupby' ? setGroupByColumn : setSelectedColumn}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose column" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredColumns.map((col, index) => (
                      <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name} ({col.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {operation === 'count' && selectedTable && (
              <div className="space-y-2">
                <Label htmlFor="column">Column (Optional)</Label>
                <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose column (leave empty for all rows)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem key="all-rows" value="ALL_ROWS">All Rows (*)</SelectItem>
                    {filteredColumns.map((col, index) => (
                      <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name} ({col.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {operation === 'orderby' && selectedTable && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="orderColumn">Order By Column</Label>
                  <Select value={orderByColumn} onValueChange={setOrderByColumn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose column" />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col, index) => (
                        <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="direction">Direction</Label>
                  <Select value={orderDirection} onValueChange={setOrderDirection}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem key="ASC" value="ASC">Ascending</SelectItem>
                      <SelectItem key="DESC" value="DESC">Descending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {operation === 'having' && selectedTable && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="groupByColumn">Group By Column</Label>
                  <Select value={groupByColumn} onValueChange={setGroupByColumn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose column to group by" />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col, index) => (
                        <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="havingColumn">Having Column</Label>
                    <Select value={havingColumn} onValueChange={setHavingColumn}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose column for having" />
                      </SelectTrigger>
                      <SelectContent>
                        {columns.map((col, index) => (
                          <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="havingOperator">Operator</Label>
                    <Select value={havingOperator} onValueChange={setHavingOperator}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose operator" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem key="having-=" value="=">=</SelectItem>
                        <SelectItem key="having-<" value="<">{ '<' }</SelectItem>
                        <SelectItem key="having->" value=">">{ '>' }</SelectItem>
                        <SelectItem key="having-LIKE" value="LIKE">LIKE</SelectItem>
                        <SelectItem key="having-IN" value="IN">IN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="havingValue">Value</Label>
                    <Input
                      id="havingValue"
                      placeholder={havingOperator === 'IN' ? "Enter comma-separated values" : "Enter filter value"}
                      value={havingValue}
                      onChange={(e) => setHavingValue(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {operation === 'distinct' && selectedTable && (
              <div className="space-y-2">
                <Label htmlFor="column">Column</Label>
                <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose column (leave empty for all columns)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem key="all-columns" value="ALL">All Columns (*)</SelectItem>
                    {columns.map((col, index) => (
                      <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name}{col.type && col.type.trim() ? ` (${col.type.trim()})` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(operation === 'min' || operation === 'max') && selectedTable && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="minMaxOperation">Operation</Label>
                  <Select value={minMaxOperation} onValueChange={(value: 'MIN' | 'MAX') => setMinMaxOperation(value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose operation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem key="MIN" value="MIN">MIN</SelectItem>
                      <SelectItem key="MAX" value="MAX">MAX</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="column">Column</Label>
                  <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose column" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredColumns.map((col, index) => (
                        <SelectItem key={`${col.name}-${index}`} value={col.name}>{col.name} ({col.type})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Generated Query */}
        {query && (
          <Card className="p-6 mb-6">
            <h3 className="text-lg font-semibold mb-4">Generated Query</h3>
            <pre className="bg-muted p-4 rounded-md text-sm overflow-x-auto">{query}</pre>
          </Card>
        )}

        {/* Query Results */}
        {queryResults && (
          <Card className="p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Query Results</h3>
              <div className="text-sm text-muted-foreground">
                {queryResults.rowCount} rows returned
                {queryResults.rowsAffected > 0 && `, ${queryResults.rowsAffected} rows affected`}
              </div>
            </div>

            {queryResults.data.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-border">
                  <thead>
                    <tr className="bg-muted">
                      {queryResults.columns.map((col, index) => (
                        <th key={index} className="border border-border px-4 py-2 text-left text-sm font-medium">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {queryResults.data.map((row, rowIndex) => (
                      <tr key={rowIndex} className="hover:bg-muted/50">
                        {queryResults.columns.map((col, colIndex) => (
                          <td key={colIndex} className="border border-border px-4 py-2 text-sm">
                            {String(row[col] || '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No data returned from query
              </div>
            )}
          </Card>
        )}

        {/* Comparison Results */}
        {comparisonResults && (
          <Card className="p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Comparison Results</h3>
              <div className={`text-sm font-medium px-3 py-1 rounded-full ${
                comparisonResults.status === 'PASS'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {comparisonResults.status}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-4">
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">Source Result</h4>
                <div className="p-3 bg-muted rounded-md">
                  <pre className="text-sm">{JSON.stringify(comparisonResults.sourceResult, null, 2)}</pre>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">Target Result</h4>
                <div className="p-3 bg-muted rounded-md">
                  <pre className="text-sm">{JSON.stringify(comparisonResults.targetResult, null, 2)}</pre>
                </div>
              </div>
            </div>

            {comparisonResults.error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                <h4 className="font-medium text-sm text-red-800 mb-1">Error Details</h4>
                <p className="text-sm text-red-700">{comparisonResults.error}</p>
              </div>
            )}

            <div className="mt-4 text-xs text-muted-foreground">
              Executed at: {new Date(comparisonResults.executionTimestamp).toLocaleString()}
            </div>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/test-lab-operations')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Operations
          </Button>
          <div className="flex gap-4">
            <Button
              size="lg"
              disabled={!query || executing}
              onClick={handleExecute}
              className="gap-2"
              variant="outline"
            >
              {executing ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Executing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Execute Query
                </>
              )}
            </Button>
            <Button
              size="lg"
              disabled={!query || executing || !sourceConnection || !targetConnection}
              onClick={handleCompareExecute}
              className="gap-2"
            >
              {executing ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Comparing...
                </>
              ) : (
                <>
                  <TestTube className="h-4 w-4" />
                  Compare & Test
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestLabQueryBuilder;
