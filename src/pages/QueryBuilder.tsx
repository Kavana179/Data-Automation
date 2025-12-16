import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Play } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";
import { useToast } from "@/hooks/use-toast";

const QueryBuilder = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { sourceConnection, targetConnection, setSourceQueryResults, setTargetQueryResults } = useDatabase();

  const operation = searchParams.get('operation') || '';
  const isSource = location.pathname.includes('source');

  const [tables, setTables] = useState<string[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Query parameters
  const [selectedTable, setSelectedTable] = useState('');
  const [selectedColumn, setSelectedColumn] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [joinTable, setJoinTable] = useState('');
  const [joinColumns, setJoinColumns] = useState<string[]>([]);
  const [joinColumn1, setJoinColumn1] = useState('');
  const [joinColumn2, setJoinColumn2] = useState('');
  const [groupByColumn, setGroupByColumn] = useState('');
  const [orderByColumn, setOrderByColumn] = useState('');
  const [orderDirection, setOrderDirection] = useState('ASC');

  // Query execution results
  const [queryResults, setQueryResults] = useState<{
    query: string;
    columns: string[];
    data: any[];
    rowCount: number;
    rowsAffected: number;
  } | null>(null);
  const [executing, setExecuting] = useState(false);

  const connection = isSource ? sourceConnection : targetConnection;

  useEffect(() => {
    const fetchTables = async () => {
      if (!connection) {
        navigate(isSource ? '/source' : '/target');
        return;
      }

      setLoading(true);
      try {
        const tableList = await databaseService.getTables(connection);
        setTables(tableList);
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
  }, [connection, navigate, isSource, toast]);

  useEffect(() => {
    const fetchColumns = async () => {
      if (!selectedTable || !connection) return;

      try {
        const tableData = await databaseService.getTableData(connection, selectedTable, 1);
        setColumns(tableData.columns.map(col => col.name));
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
  }, [selectedTable, connection, toast]);

  useEffect(() => {
    const fetchJoinColumns = async () => {
      if (!joinTable || !connection) return;

      try {
        const tableData = await databaseService.getTableData(connection, joinTable, 1);
        setJoinColumns(tableData.columns.map(col => col.name));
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
  }, [joinTable, connection, toast]);

  const generateQuery = () => {
    switch (operation) {
      case 'all':
        return selectedTable ? `SELECT * FROM ${selectedTable}` : '';

      case 'where':
        if (!selectedTable || !selectedColumn || !filterValue) return '';
        return `SELECT * FROM ${selectedTable} WHERE ${selectedColumn} = '${filterValue}'`;

      case 'join':
        if (!selectedTable || !joinTable || !joinColumn1 || !joinColumn2) return '';
        return `SELECT * FROM ${selectedTable} JOIN ${joinTable} ON ${selectedTable}.${joinColumn1} = ${joinTable}.${joinColumn2}`;

      case 'groupby':
        if (!selectedTable || !groupByColumn) return '';
        return `SELECT ${groupByColumn}, COUNT(*) FROM ${selectedTable} GROUP BY ${groupByColumn}`;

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

      case 'concat':
        if (!selectedTable || columns.length < 2) return '';
        return `SELECT CONCAT(${columns.slice(0, 2).join(', ')}) FROM ${selectedTable}`;

      default:
        return '';
    }
  };

  const query = generateQuery();

  const handleExecute = async () => {
    if (!query || !connection) return;

    setExecuting(true);
    setQueryResults(null);

    try {
      const results = await databaseService.executeQuery(connection, query);
      setQueryResults(results);

      // Store results in context
      if (isSource) {
        setSourceQueryResults(results.data);
      } else {
        setTargetQueryResults(results.data);
      }

      toast({
        title: "Query Executed Successfully",
        description: `Returned ${results.rowCount} rows`,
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

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            {isSource ? 'Source' : 'Target'} Query Builder - {operation.toUpperCase()}
          </h1>
          <p className="text-muted-foreground">
            Build your {operation} query for the {isSource ? 'source' : 'target'} database.
          </p>
        </div>

        {/* Query Builder */}
        <Card className="p-6 mb-6">
          <div className="space-y-6">
            {/* Table Selection */}
            <div className="space-y-2">
              <Label htmlFor="table">Select Table</Label>
              <Select value={selectedTable} onValueChange={setSelectedTable}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a table" />
                </SelectTrigger>
                <SelectContent>
                  {tables.map((table) => (
                    <SelectItem key={table} value={table}>{table}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Operation-specific fields */}
            {operation === 'where' && selectedTable && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="column">Column</Label>
                  <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose column" />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col) => (
                        <SelectItem key={col} value={col}>{col}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="value">Value</Label>
                  <Input
                    id="value"
                    placeholder="Enter filter value"
                    value={filterValue}
                    onChange={(e) => setFilterValue(e.target.value)}
                  />
                </div>
              </div>
            )}

            {operation === 'join' && selectedTable && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="joinTable">Join Table</Label>
                  <Select value={joinTable} onValueChange={setJoinTable}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose table to join" />
                    </SelectTrigger>
                    <SelectContent>
                      {tables.filter(t => t !== selectedTable).map((table) => (
                        <SelectItem key={table} value={table}>{table}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{selectedTable} Column</Label>
                    <Select value={joinColumn1} onValueChange={setJoinColumn1}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose column" />
                      </SelectTrigger>
                      <SelectContent>
                        {columns.map((col) => (
                          <SelectItem key={col} value={col}>{col}</SelectItem>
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
                        {joinColumns.map((col) => (
                          <SelectItem key={col} value={col}>{col}</SelectItem>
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
                    {columns.map((col) => (
                      <SelectItem key={col} value={col}>{col}</SelectItem>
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
                      {columns.map((col) => (
                        <SelectItem key={col} value={col}>{col}</SelectItem>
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
                      <SelectItem value="ASC">Ascending</SelectItem>
                      <SelectItem value="DESC">Descending</SelectItem>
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

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate(isSource ? '/source-operations' : '/target-operations')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Operations
          </Button>
          <Button
            size="lg"
            disabled={!query || executing}
            onClick={handleExecute}
            className="gap-2"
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
        </div>
      </div>
    </div>
  );
};

export default QueryBuilder;