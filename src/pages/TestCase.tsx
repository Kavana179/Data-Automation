import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, ArrowLeft, Database, Loader2, Play, Target } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { ProgressSteps } from "@/components/ProgressSteps";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";
import { useToast } from "@/hooks/use-toast";
import DataTable from "@/components/DataTable";

const steps = [
  { id: 1, title: "Connect", description: "Connect databases" },
  { id: 2, title: "Test Case", description: "Define test case" },
  { id: 3, title: "Execute", description: "Run test and verify" },
];

const operations = [
  { id: "all", name: "ALL" },
  { id: "plus", name: "+" },
  { id: "minus", name: "-" },
  { id: "groupby", name: "Group By" },
];

const TestCase = () => {
  const navigate = useNavigate();
  const { projectId, moduleId, testCaseId } = useParams();
  const { toast } = useToast();
  const {
    projects,
    sourceConnection,
    targetConnection,
    updateTestCase
  } = useDatabase();

  // Find the current test case
  const project = projects.find(p => p.id === projectId);
  const module = project?.modules.find(m => m.id === moduleId);
  const testCase = module?.testCases.find(tc => tc.id === testCaseId);

  if (!project || !module || !testCase) {
    return <div>Test case not found</div>;
  }

  // Local state for operations (loaded from/saved to test case)
  const [testDescription, setTestDescription] = useState(testCase?.name || '');
  const [sourceQuery, setSourceQuery] = useState(testCase?.sourceQuery || '');
  const [targetQuery, setTargetQuery] = useState(testCase?.targetQuery || '');
  const [selectedData, setSelectedData] = useState<any[]>(testCase?.selectedData || []);
  const [testOperations, setTestOperations] = useState<string[]>(testCase?.testOperations || []);
  const [resultData, setResultData] = useState<any[]>(testCase?.resultData || []);
  const [generatedQuery, setGeneratedQuery] = useState<string>(testCase?.generatedQuery || '');
  const [queryResults, setQueryResults] = useState<any>(testCase?.queryResults || null);

  const [availableTables, setAvailableTables] = useState<string[]>([]);
  const [tableData, setTableData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedOperations, setSelectedOperations] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [executing, setExecuting] = useState(false);

  useEffect(() => {
    const fetchTablesAndData = async () => {
      if (!sourceConnection) {
        navigate('/');
        return;
      }

      setLoading(true);
      try {
        // Get available tables
        const tables = await databaseService.getTables(sourceConnection);
        setAvailableTables(tables);

        // Fetch data for all tables
        const dataPromises = tables.map(async (tableName) => {
          try {
            const result = await databaseService.getTableData(sourceConnection, tableName, 100);
            return result;
          } catch (error) {
            console.error(`Failed to fetch data for table ${tableName}:`, error);
            return null;
          }
        });

        const dataResults = await Promise.all(dataPromises);
        setTableData(dataResults.filter(result => result !== null));
      } catch (error) {
        console.error('Failed to fetch tables and data:', error);
        toast({
          title: "Error",
          description: "Failed to fetch tables and data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchTablesAndData();
  }, [sourceConnection, navigate, toast]);

  const generateQuery = () => {
    if (selectedOperations.length === 0 || !selectedTable) return;

    let query = `SELECT `;

    if (selectedOperations.includes('all')) {
      query += `* FROM ${selectedTable}`;
    } else {
      // Build query based on selected operations
      const selectParts: string[] = [];

      if (selectedOperations.includes('count')) {
        selectParts.push('COUNT(*) as count');
      }

      if (selectedOperations.includes('sum')) {
        // For simplicity, sum all numeric columns - in real implementation you'd select specific columns
        selectParts.push('SUM(*) as total_sum');
      }

      if (selectedOperations.includes('avg')) {
        selectParts.push('AVG(*) as average');
      }

      if (selectedOperations.includes('plus')) {
        // This is a simplified version - in practice you'd need column selection
        selectParts.push('*');
      }

      if (selectedOperations.includes('minus')) {
        selectParts.push('*');
      }

      if (selectedOperations.includes('groupby')) {
        // Group by would need a column specification
        query = `SELECT *, COUNT(*) as count FROM ${selectedTable} GROUP BY id`; // Assuming 'id' column
      } else {
        query += selectParts.length > 0 ? selectParts.join(', ') : '*';
        query += ` FROM ${selectedTable}`;
      }
    }

    setGeneratedQuery(query);
  };

  const executeQuery = async () => {
    if (!generatedQuery || !sourceConnection) return;

    setExecuting(true);
    try {
      const results = await databaseService.executeQuery(sourceConnection, generatedQuery);
      setQueryResults(results);
      toast({
        title: "Query Executed Successfully",
        description: `Returned ${results.rowCount} rows`,
      });
      // Auto-save after query execution
      setTimeout(() => {
        if (projectId && moduleId && testCaseId) {
          updateTestCase(projectId, moduleId, testCaseId, { queryResults: results });
        }
      }, 100);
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

  const saveTestCaseData = () => {
    if (projectId && moduleId && testCaseId) {
      updateTestCase(projectId, moduleId, testCaseId, {
        sourceQuery,
        targetQuery,
        selectedData,
        testOperations,
        resultData,
        generatedQuery,
        queryResults
      });
      toast({
        title: "Saved",
        description: "Test case data saved successfully",
      });
    }
  };

  const handleExecuteOperations = () => {
    if (selectedData.length === 0 || testOperations.length === 0) return;

    let result = [...selectedData];

    testOperations.forEach(operation => {
      switch (operation) {
        case 'all':
          // Return all selected data
          break;
        case 'plus':
          // Addition operation - sum numeric columns
          result = result.map(row => {
            const numericValues = Object.values(row).filter(val => typeof val === 'number');
            const sum = numericValues.reduce((acc: number, val: number) => acc + val, 0);
            return { ...row, sum };
          });
          break;
        case 'minus':
          // Subtraction operation - subtract numeric columns
          result = result.map(row => {
            const numericValues = Object.values(row).filter(val => typeof val === 'number');
            const difference = numericValues.reduce((acc: number, val: number) => acc - val, 0);
            return { ...row, difference };
          });
          break;
        case 'groupby':
          // Group by first column and count
          const groups: { [key: string]: number } = {};
          result.forEach(row => {
            const firstCol = Object.keys(row)[0];
            const key = row[firstCol]?.toString() || 'null';
            groups[key] = (groups[key] || 0) + 1;
          });
          result = Object.entries(groups).map(([key, count]) => ({ group: key, count }));
          break;
        default:
          break;
      }
    });

    setResultData(result);
    // Auto-save after operations
    setTimeout(saveTestCaseData, 100);
  };

  const canProceed = testDescription && sourceQuery && targetQuery && selectedData.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Progress Steps */}
        <div className="mb-12">
          <ProgressSteps steps={steps} currentStep={2} completedSteps={[1]} />
        </div>

        {/* Breadcrumb and Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
            <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/planning")}>
              Automation Planning
            </button>
            <span>/</span>
            <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/projects")}>
              Projects
            </button>
            <span>/</span>
            <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${project.id}`)}>
              {project.name}
            </button>
            <span>/</span>
            <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${project.id}/modules/${module.id}`)}>
              {module.name}
            </button>
            <span>/</span>
            <button className="hover:text-blue-600 hover:underline">
              {testCase.name}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">Execute Test Case: {testCase.name}</h1>
              <p className="text-muted-foreground">
                Test Case ID: {testCase.testCaseId} | Module: {module.name} | Project: {project.name}
              </p>
            </div>
            <Button
              className="justify-center gap-2 whitespace-nowrap rounded-md font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 h-10 px-4 py-2 flex items-center space-x-2 text-sm bg-blue-500 text-white hover:bg-blue-600"
              onClick={() => navigate("/")}
            >
              <Target className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </Button>
          </div>
        </div>

        {/* Test Case Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Test Description */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Test Description</h3>
            <Input
              placeholder="Enter test case description..."
              value={testDescription}
              onChange={(e) => setTestDescription(e.target.value)}
              className="text-xs"
            />
          </Card>

          {/* Source Condition */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Source Condition</h3>
            <Textarea
              value="SELECT * FROM"
              readOnly
              rows={2}
              className="text-xs resize-none"
            />
            <Textarea
              placeholder="Add conditions..."
              value={sourceQuery}
              onChange={(e) => setSourceQuery(e.target.value)}
              rows={3}
              className="text-xs mt-2"
            />
          </Card>

          {/* Source Data Selection */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Source Data</h3>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              </div>
            ) : tableData.length > 0 ? (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {tableData.map((tableResult, index) => (
                  <DataTable
                    key={index}
                    tableName={tableResult.tableName}
                    columns={tableResult.columns}
                    data={tableResult.data}
                    maxRows={5}
                    selectable={true}
                    onSelectionChange={(selectedRows) => {
                      const newSelectedData = [...selectedData];
                      const filteredData = newSelectedData.filter(item => item.tableName !== tableResult.tableName);
                      selectedRows.forEach(row => {
                        filteredData.push({ tableName: tableResult.tableName, ...row });
                      });
                      setSelectedData(filteredData);
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center">No data</p>
            )}
          </Card>

          {/* Operations */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Operations</h3>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {operations.map((op) => (
                <div key={op.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={op.id}
                    checked={selectedOperations.includes(op.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedOperations([...selectedOperations, op.id]);
                      } else {
                        setSelectedOperations(selectedOperations.filter(id => id !== op.id));
                      }
                    }}
                  />
                  <label htmlFor={op.id} className="text-xs cursor-pointer">
                    {op.name}
                  </label>
                </div>
              ))}
            </div>
          </Card>

          {/* Table Selection */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Table Selection</h3>
            <Select value={selectedTable} onValueChange={setSelectedTable}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="Select table" />
              </SelectTrigger>
              <SelectContent>
                {availableTables.map((table) => (
                  <SelectItem key={table} value={table} className="text-xs">
                    {table}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => generateQuery()}
              disabled={selectedOperations.length === 0 || !selectedTable}
              size="sm"
              className="mt-3 w-full text-xs"
            >
              Generate Query
            </Button>
          </Card>

          {/* Result/Output */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Output</h3>
            {resultData.length > 0 ? (
              <DataTable
                tableName=""
                columns={Object.keys(resultData[0] || {})}
                data={resultData}
                maxRows={10}
              />
            ) : (
              <p className="text-xs text-slate-500 text-center">No output yet</p>
            )}
          </Card>

          {/* Generated Query */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Generated Query</h3>
            {generatedQuery ? (
              <div className="space-y-3">
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">{generatedQuery}</pre>
                <Button
                  onClick={executeQuery}
                  disabled={executing}
                  size="sm"
                  className="w-full text-xs gap-2"
                >
                  {executing ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Executing...
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" />
                      Execute Query
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center">No query generated yet</p>
            )}
          </Card>

          {/* Query Results */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Query Results</h3>
            {queryResults ? (
              <div className="space-y-3">
                <div className="text-xs text-muted-foreground">
                  {queryResults.rowCount} rows returned
                </div>
                {queryResults.data.length > 0 ? (
                  <DataTable
                    tableName=""
                    columns={queryResults.columns}
                    data={queryResults.data}
                    maxRows={10}
                  />
                ) : (
                  <p className="text-xs text-slate-500 text-center">No data returned</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center">No results yet</p>
            )}
          </Card>

          {/* Target Condition */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 text-center">Target Condition</h3>
            <Textarea
              value="SELECT * FROM"
              readOnly
              rows={2}
              className="text-xs resize-none"
            />
            <Textarea
              placeholder="Add conditions..."
              value={targetQuery}
              onChange={(e) => setTargetQuery(e.target.value)}
              rows={3}
              className="text-xs mt-2"
            />
          </Card>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between mt-8">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate(`/projects/${projectId}/modules/${moduleId}`)}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Test Cases
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={saveTestCaseData}
              className="gap-2"
            >
              Save Test Case
            </Button>
            <Button
              size="lg"
              disabled={!canProceed}
              onClick={() => navigate("/operations")}
              className="gap-2"
            >
              Continue to Execute
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestCase;