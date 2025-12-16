import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Code, FolderOpen, Settings, TestTube, ArrowRight, ArrowLeft, Database, Target } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";
import { databaseService } from "@/lib/database";

const Development = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { projects, addTestCase, sourceConnection } = useDatabase();

  const createTestCase = searchParams.get('createTestCase') === 'true';
  const urlProjectId = searchParams.get('projectId');
  const urlModuleId = searchParams.get('moduleId');

  const [showTestDialog, setShowTestDialog] = useState(false);
  const [showSourceConfig, setShowSourceConfig] = useState(false);
  const [showTargetConfig, setShowTargetConfig] = useState(false);
  const [showComparisonConfig, setShowComparisonConfig] = useState(false);
  const [showFinalConfig, setShowFinalConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [availableTables, setAvailableTables] = useState<string[]>([]);
  const [sourceTableColumns, setSourceTableColumns] = useState<string[]>([]);
  const [targetTableColumns, setTargetTableColumns] = useState<string[]>([]);

  const [testCaseData, setTestCaseData] = useState({
    name: "",
    description: "",
    operation: "",
    sourceTable: "",
    sourceColumns: [] as string[],
    targetTable: "",
    targetColumns: [] as string[],
    comparisonType: "",
    sourceQuery: "",
    targetQuery: "",
    orderDirection: "ASC" as "ASC" | "DESC",
    // WHERE operation fields
    whereColumn: "",
    whereOperator: "=" as "=" | "<" | ">" | "LIKE" | "IN",
    whereValue: "",
    // JOIN operation fields
    joinType: "INNER" as "INNER" | "LEFT",
    joinTable: "",
    joinColumn1: "",
    joinColumn2: "",
    // Configuration tracking
    sourceConfigured: false,
    targetConfigured: false
  });

  // Check if projects exist
  if (projects.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-semibold mb-4">Access Denied</h2>
          <p className="text-muted-foreground mb-6">
            Please complete the Planning phase first by creating a project and module.
          </p>
          <Button onClick={() => navigate("/planning")}>
            Go to Planning
          </Button>
        </Card>
      </div>
    );
  }

  // Get the current project and module from URL params
  const currentProject = urlProjectId ? projects.find(p => p.id === urlProjectId) : null;
  const currentModule = currentProject && urlModuleId
    ? currentProject.modules.find(m => m.id === urlModuleId)
    : null;

  // If no project/module specified, redirect to projects page
  if (!currentProject || !currentModule) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-semibold mb-4">Select Project and Module</h2>
          <p className="text-muted-foreground mb-6">
            Please select a project and module to work with before creating test cases.
          </p>
          <Button onClick={() => navigate("/projects")}>
            Go to Projects
          </Button>
        </Card>
      </div>
    );
  }

  useEffect(() => {
    if (createTestCase) {
      setShowTestDialog(true);
      // Reset configuration state
      setTestCaseData(prev => ({
        ...prev,
        sourceConfigured: false,
        targetConfigured: false
      }));
    }
  }, [createTestCase]);

  useEffect(() => {
    const fetchTables = async () => {
      if (!sourceConnection) return;

      setLoading(true);
      try {
        const tables = await databaseService.getTables(sourceConnection);
        setAvailableTables(tables);
      } catch (error) {
        console.error('Failed to fetch tables:', error);
        toast({
          title: "Error",
          description: "Failed to fetch tables",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchTables();
  }, [sourceConnection, toast]);

  const fetchTableColumns = async (tableName: string, isSource: boolean) => {
    if (!sourceConnection) return;

    try {
      const result = await databaseService.getTableData(sourceConnection, tableName, 1);
      const columns = (result.columns || []).map((col: any) => typeof col === 'string' ? col : col.name);
      if (isSource) {
        setSourceTableColumns(columns);
      } else {
        setTargetTableColumns(columns);
      }
    } catch (error) {
      console.error(`Failed to fetch columns for ${tableName}:`, error);
      toast({
        title: "Error",
        description: `Failed to fetch columns for ${tableName}`,
        variant: "destructive",
      });
    }
  };

  const generateQuery = (tableName: string, columns: string[], operation: string, data?: any) => {
    if (!tableName) return "";

    switch (operation) {
      case "COUNT":
        return `SELECT COUNT(*) as count FROM ${tableName}`;
      
      case "SUM":
        if (columns.length === 0) return "";
        const numericColumns = columns.filter(col => col.toLowerCase().includes('amount') || col.toLowerCase().includes('price') || col.toLowerCase().includes('total'));
        if (numericColumns.length > 0) {
          return `SELECT SUM(${numericColumns[0]}) as total_sum FROM ${tableName}`;
        }
        return `SELECT SUM(${columns[0]}) as total_sum FROM ${tableName}`;
      
      case "AVG":
        if (columns.length === 0) return "";
        return `SELECT AVG(${columns[0]}) FROM ${tableName}`;
      
      case "MIN":
        if (columns.length === 0) return "";
        return `SELECT MIN(${columns[0]}) FROM ${tableName}`;
      
      case "MAX":
        if (columns.length === 0) return "";
        return `SELECT MAX(${columns[0]}) FROM ${tableName}`;
      
      case "GROUP BY":
        if (columns.length === 0) return "";
        return `SELECT ${columns.join(', ')}, COUNT(*) as count FROM ${tableName} GROUP BY ${columns.join(', ')}`;
      
      case "DISTINCT":
        if (columns.length === 0) return `SELECT DISTINCT * FROM ${tableName}`;
        return `SELECT DISTINCT ${columns.join(', ')} FROM ${tableName}`;
      
      case "Duplicate Check":
        if (columns.length === 0) return "";
        return `SELECT ${columns.join(', ')}, COUNT(*) as duplicate_count FROM ${tableName} GROUP BY ${columns.join(', ')} HAVING COUNT(*) > 1`;
      
      case "Null Check":
        if (columns.length === 0) return "";
        const nullChecks = columns.map(col => `${col} IS NULL`).join(' OR ');
        return `SELECT * FROM ${tableName} WHERE ${nullChecks}`;
      
      case "WHERE":
        if (!data?.whereColumn || !data?.whereValue) return "";
        let whereClause = '';
        if (data.whereOperator === 'IN') {
          const values = data.whereValue.split(',').map(v => `'${v.trim()}'`).join(', ');
          whereClause = `${data.whereColumn} IN (${values})`;
        } else if (data.whereOperator === 'LIKE') {
          whereClause = `${data.whereColumn} LIKE '${data.whereValue}'`;
        } else {
          whereClause = `${data.whereColumn} ${data.whereOperator} '${data.whereValue}'`;
        }
        return `SELECT * FROM ${tableName} WHERE ${whereClause}`;
      
      case "ORDER BY":
        if (columns.length === 0) return "";
        const direction = data ? data.orderDirection : "ASC";
        return `SELECT * FROM ${tableName} ORDER BY ${columns[0]} ${direction}`;
      
      case "JOIN":
        if (!data?.joinTable || !data?.joinColumn1 || !data?.joinColumn2) return "";
        return `SELECT * FROM ${tableName} ${data.joinType} JOIN ${data.joinTable} ON ${tableName}.${data.joinColumn1} = ${data.joinTable}.${data.joinColumn2}`;
      
      case "CONCAT":
        if (columns.length < 2) return `SELECT CONCAT(${columns.join(', ')}) FROM ${tableName}`;
        return `SELECT CONCAT(${columns.slice(0, 2).join(', ')}) FROM ${tableName}`;
      
      case "Lookup":
        return `SELECT * FROM ${tableName}`;
      
      default:
        return `SELECT * FROM ${tableName}`;
    }
  };

  // Removed step navigation functions - now using modal dialogs

  const handleCreateTestCase = () => {
    if (testCaseData.name.trim() && currentProject && currentModule) {
      addTestCase(currentProject.id, currentModule.id, {
        name: testCaseData.name,
        description: testCaseData.description,
        priority: 'Medium',
        operation: testCaseData.operation,
        sourceTable: testCaseData.sourceTable,
        sourceColumns: testCaseData.sourceColumns,
        sourceQuery: testCaseData.sourceQuery,
        targetTable: testCaseData.targetTable,
        targetColumns: testCaseData.targetColumns,
        targetQuery: testCaseData.targetQuery,
        comparisonType: testCaseData.comparisonType,
        // Include WHERE and JOIN data
        whereColumn: testCaseData.whereColumn,
        whereOperator: testCaseData.whereOperator,
        whereValue: testCaseData.whereValue,
        joinType: testCaseData.joinType,
        joinTable: testCaseData.joinTable,
        joinColumn1: testCaseData.joinColumn1,
        joinColumn2: testCaseData.joinColumn2
      });
      toast({
        title: "Created",
        description: `Test case "${testCaseData.name}" created successfully for ${currentProject.name} / ${currentModule.name}`,
      });
      setTestCaseData({
        name: "",
        description: "",
        operation: "",
        sourceTable: "",
        sourceColumns: [],
        targetTable: "",
        targetColumns: [],
        comparisonType: "",
        sourceQuery: "",
        targetQuery: "",
        orderDirection: "ASC",
        whereColumn: "",
        whereOperator: "=",
        whereValue: "",
        joinType: "INNER",
        joinTable: "",
        joinColumn1: "",
        joinColumn2: "",
        sourceConfigured: false,
        targetConfigured: false
      });
      setShowTestDialog(false);
      setShowSourceConfig(false);
      setShowTargetConfig(false);
      setShowComparisonConfig(false);
      setShowFinalConfig(false);
      // Navigate back to test cases page after creation
      navigate(`/projects/${currentProject.id}/modules/${currentModule.id}`);
    }
  };

  const handleColumnSelection = (column: string, isSource: boolean, checked: boolean) => {
    if (isSource) {
      const newColumns = checked
        ? [...testCaseData.sourceColumns, column]
        : testCaseData.sourceColumns.filter(c => c !== column);
      const newQuery = generateQuery(testCaseData.sourceTable, newColumns, testCaseData.operation, testCaseData);
      setTestCaseData({
        ...testCaseData,
        sourceColumns: newColumns,
        sourceQuery: newQuery
      });
    } else {
      const newColumns = checked
        ? [...testCaseData.targetColumns, column]
        : testCaseData.targetColumns.filter(c => c !== column);
      const newQuery = generateQuery(testCaseData.targetTable, newColumns, testCaseData.operation, testCaseData);
      setTestCaseData({
        ...testCaseData,
        targetColumns: newColumns,
        targetQuery: newQuery
      });
    }
  };

  const handleTableSelection = (tableName: string, isSource: boolean) => {
    if (isSource) {
      const newData = {
        ...testCaseData,
        sourceTable: tableName,
        sourceColumns: testCaseData.operation === "ALL" ? [] : testCaseData.sourceColumns,
        sourceQuery: ""
      };
      const query = generateQuery(tableName, newData.sourceColumns, testCaseData.operation, newData);
      setTestCaseData({
        ...newData,
        sourceQuery: query
      });
      fetchTableColumns(tableName, true);
    } else {
      const newData = {
        ...testCaseData,
        targetTable: tableName,
        targetColumns: testCaseData.operation === "ALL" ? [] : testCaseData.targetColumns,
        targetQuery: ""
      };
      const query = generateQuery(tableName, newData.targetColumns, testCaseData.operation, newData);
      setTestCaseData({
        ...newData,
        targetQuery: query
      });
      fetchTableColumns(tableName, false);
    }
  };

  const handleSaveSourceConfig = () => {
    const isConfigured = testCaseData.sourceTable !== "" && (testCaseData.operation === "ALL" || testCaseData.sourceColumns.length > 0);
    if (isConfigured) {
      setTestCaseData(prev => ({ ...prev, sourceConfigured: true }));
      setShowSourceConfig(false);
    }
  };

  const handleSaveTargetConfig = () => {
    const isConfigured = testCaseData.targetTable !== "" && (testCaseData.operation === "ALL" || testCaseData.targetColumns.length > 0);
    if (isConfigured) {
      setTestCaseData(prev => ({ ...prev, targetConfigured: true }));
      setShowTargetConfig(false);
    }
  };

  // Removed old renderStepContent function - replaced with new modal-based UI

  // Removed canProceedToNext function - now using modal-based validation


  if (showTestDialog) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="mb-8">
            {/* Breadcrumb */}
            <div className="flex items-center space-x-2 text-sm text-gray-600 mb-4">
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/planning")}>
                Automation Planning
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/projects")}>
                Projects
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${currentProject?.id}`)}>
                {currentProject?.name}
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${currentProject?.id}/modules/${currentModule?.id}`)}>
                {currentModule?.name}
              </button>
              <span>/</span>
              <span>Create Test Case</span>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setShowTestDialog(false);
                setTestCaseData({
                  name: "",
                  description: "",
                  operation: "",
                  sourceTable: "",
                  sourceColumns: [],
                  targetTable: "",
                  targetColumns: [],
                  comparisonType: "",
                  sourceQuery: "",
                  targetQuery: "",
                  orderDirection: "ASC",
                  whereColumn: "",
                  whereOperator: "=",
                  whereValue: "",
                  joinType: "INNER",
                  joinTable: "",
                  joinColumn1: "",
                  joinColumn2: "",
                  sourceConfigured: false,
                  targetConfigured: false
                });
                setShowSourceConfig(false);
                setShowTargetConfig(false);
                setShowComparisonConfig(false);
                setShowFinalConfig(false);
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Test Cases
            </Button>
          </div>

          <Card className="rounded-lg border text-card-foreground shadow-sm bg-white backdrop-blur-sm border-gray-200 p-8">
            <div className="mb-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Create Test Case</h1>
                  <p className="text-gray-600 mt-1">
                    Project: <span className="font-medium text-blue-600">{currentProject?.name}</span> |
                    Module: <span className="font-medium text-blue-600">{currentModule?.name}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t pt-8">
              {/* Source and Target Blocks */}
              <div className="grid grid-cols-2 gap-8 mb-8">
                <Card
                  className={`p-6 cursor-pointer transition-all duration-300 border-2 ${
                    testCaseData.sourceConfigured
                      ? "border-green-300 bg-green-50 hover:border-green-400"
                      : "border-blue-300 bg-blue-50 hover:border-blue-400"
                  }`}
                  onClick={() => setShowSourceConfig(true)}
                >
                  <div className="text-center">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                      testCaseData.sourceConfigured ? "bg-green-500" : "bg-blue-500"
                    }`}>
                      <Database className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Source</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      {testCaseData.sourceConfigured
                        ? `Configured: ${testCaseData.sourceTable}`
                        : "Click to configure source table and operations"
                      }
                    </p>
                    {testCaseData.sourceConfigured && (
                      <div className="text-green-600 font-medium">✓ Configured</div>
                    )}
                  </div>
                </Card>

                <Card
                  className={`p-6 cursor-pointer transition-all duration-300 border-2 ${
                    testCaseData.targetConfigured
                      ? "border-green-300 bg-green-50 hover:border-green-400"
                      : "border-purple-300 bg-purple-50 hover:border-purple-400"
                  }`}
                  onClick={() => setShowTargetConfig(true)}
                >
                  <div className="text-center">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                      testCaseData.targetConfigured ? "bg-green-500" : "bg-purple-500"
                    }`}>
                      <Target className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Target</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      {testCaseData.targetConfigured
                        ? `Configured: ${testCaseData.targetTable}`
                        : "Click to configure target table and operations"
                      }
                    </p>
                    {testCaseData.targetConfigured && (
                      <div className="text-green-600 font-medium">✓ Configured</div>
                    )}
                  </div>
                </Card>
              </div>

              {/* Next Steps */}
              {testCaseData.sourceConfigured && testCaseData.targetConfigured && (
                <div className="space-y-6">
                  <div className="text-center">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Both Source and Target Configured!</h3>
                    <p className="text-gray-600">Now select comparison type and enter test case details.</p>
                  </div>

                  <div className="flex justify-center gap-4">
                    <Button
                      onClick={() => setShowComparisonConfig(true)}
                      className="bg-orange-500 hover:bg-orange-600"
                    >
                      Select Comparison Type
                    </Button>
                    <Button
                      onClick={() => setShowFinalConfig(true)}
                      className="bg-green-500 hover:bg-green-600"
                    >
                      Enter Test Case Details
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Source Configuration Dialog */}
        <Dialog open={showSourceConfig} onOpenChange={setShowSourceConfig}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Configure Source</DialogTitle>
            </DialogHeader>
            <div className="space-y-6">
              {/* Operation Selection */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">1. Choose Operation</h4>
                <Select
                  value={testCaseData.operation}
                  onValueChange={(value) => setTestCaseData({ ...testCaseData, operation: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an operation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ALL (*)</SelectItem>
                    <SelectItem value="COUNT">COUNT</SelectItem>
                    <SelectItem value="SUM">SUM</SelectItem>
                    <SelectItem value="AVG">AVG</SelectItem>
                    <SelectItem value="MIN">MIN</SelectItem>
                    <SelectItem value="MAX">MAX</SelectItem>
                    <SelectItem value="GROUP BY">GROUP BY</SelectItem>
                    <SelectItem value="DISTINCT">DISTINCT</SelectItem>
                    <SelectItem value="WHERE">WHERE</SelectItem>
                    <SelectItem value="ORDER BY">ORDER BY</SelectItem>
                    <SelectItem value="JOIN">JOIN</SelectItem>
                    <SelectItem value="CONCAT">CONCAT</SelectItem>
                    <SelectItem value="Duplicate Check">Duplicate Check</SelectItem>
                    <SelectItem value="Null Check">Null Check</SelectItem>
                    <SelectItem value="Lookup">Lookup</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Table and Query Generation */}
              {testCaseData.operation && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm text-gray-900">2. Choose Source Table</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Select Source Table</label>
                      <Select
                        value={testCaseData.sourceTable}
                        onValueChange={(value) => handleTableSelection(value, true)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select table" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableTables.map((table) => (
                            <SelectItem key={table} value={table}>{table}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Source Query</label>
                      <Textarea
                        value={testCaseData.sourceQuery}
                        readOnly
                        rows={3}
                        placeholder="Query will be auto-generated"
                      />
                    </div>
                  </div>

                  {/* Column Selection and Additional Config */}
                  {sourceTableColumns.length > 0 && testCaseData.operation !== "ALL" && (
                    <div className="space-y-4">
                      <h4 className="font-semibold text-sm text-gray-900">3. Configure Operation Details</h4>
                      <div>
                        <label className="block text-sm font-medium mb-2">Select Columns</label>
                        <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto">
                          {sourceTableColumns.map((column) => (
                            <div key={column} className="flex items-center space-x-2">
                              <Checkbox
                                id={`source-${column}`}
                                checked={testCaseData.sourceColumns.includes(column)}
                                onCheckedChange={(checked) => handleColumnSelection(column, true, checked as boolean)}
                              />
                              <label htmlFor={`source-${column}`} className="text-sm">{column}</label>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Operation-specific configurations */}
                      {testCaseData.operation === "ORDER BY" && testCaseData.sourceColumns.length > 0 && (
                        <div>
                          <label className="block text-sm font-medium mb-2">Order Direction</label>
                          <Select
                            value={testCaseData.orderDirection}
                            onValueChange={(value: "ASC" | "DESC") => {
                              const newData = { ...testCaseData, orderDirection: value };
                              setTestCaseData(newData);
                              const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                              setTestCaseData({ ...newData, sourceQuery: newQuery });
                            }}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ASC">ASC</SelectItem>
                              <SelectItem value="DESC">DESC</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {testCaseData.operation === "WHERE" && testCaseData.sourceTable && (
                        <div className="space-y-3">
                          <label className="block text-sm font-medium">WHERE Condition</label>
                          <div className="grid grid-cols-3 gap-2">
                            <Select
                              value={testCaseData.whereColumn}
                              onValueChange={(value) => {
                                const newData = { ...testCaseData, whereColumn: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, sourceQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Column" />
                              </SelectTrigger>
                              <SelectContent>
                                {sourceTableColumns.map((column) => (
                                  <SelectItem key={column} value={column}>{column}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={testCaseData.whereOperator}
                              onValueChange={(value: "=" | "<" | ">" | "LIKE" | "IN") => {
                                const newData = { ...testCaseData, whereOperator: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, sourceQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="=">=</SelectItem>
                                <SelectItem value="<">{`<`}</SelectItem>
                                <SelectItem value=">">{`>`}</SelectItem>
                                <SelectItem value="LIKE">LIKE</SelectItem>
                                <SelectItem value="IN">IN</SelectItem>
                              </SelectContent>
                            </Select>
                            <Input
                              placeholder={testCaseData.whereOperator === 'IN' ? "value1,value2,value3" : "Enter value"}
                              value={testCaseData.whereValue}
                              onChange={(e) => {
                                const newData = { ...testCaseData, whereValue: e.target.value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, sourceQuery: newQuery });
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {testCaseData.operation === "JOIN" && testCaseData.sourceTable && (
                        <div className="space-y-3">
                          <label className="block text-sm font-medium">JOIN Configuration</label>
                          <div className="grid grid-cols-2 gap-2">
                            <Select
                              value={testCaseData.joinType}
                              onValueChange={(value: "INNER" | "LEFT") => {
                                const newData = { ...testCaseData, joinType: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, sourceQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="INNER">INNER JOIN</SelectItem>
                                <SelectItem value="LEFT">LEFT JOIN</SelectItem>
                              </SelectContent>
                            </Select>
                            <Select
                              value={testCaseData.joinTable}
                              onValueChange={(value) => {
                                const newData = { ...testCaseData, joinTable: value };
                                setTestCaseData(newData);
                                fetchTableColumns(value, false);
                                const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, sourceQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Join Table" />
                              </SelectTrigger>
                              <SelectContent>
                                {availableTables.filter(table => table !== testCaseData.sourceTable).map((table) => (
                                  <SelectItem key={table} value={table}>{table}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {testCaseData.joinTable && (
                            <div className="grid grid-cols-2 gap-2">
                              <Select
                                value={testCaseData.joinColumn1}
                                onValueChange={(value) => {
                                  const newData = { ...testCaseData, joinColumn1: value };
                                  setTestCaseData(newData);
                                  const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                  setTestCaseData({ ...newData, sourceQuery: newQuery });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={`${testCaseData.sourceTable} Column`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {sourceTableColumns.map((column) => (
                                    <SelectItem key={column} value={column}>{column}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Select
                                value={testCaseData.joinColumn2}
                                onValueChange={(value) => {
                                  const newData = { ...testCaseData, joinColumn2: value };
                                  setTestCaseData(newData);
                                  const newQuery = generateQuery(testCaseData.sourceTable, testCaseData.sourceColumns, testCaseData.operation, newData);
                                  setTestCaseData({ ...newData, sourceQuery: newQuery });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={`${testCaseData.joinTable} Column`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {targetTableColumns.map((column) => (
                                    <SelectItem key={column} value={column}>{column}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowSourceConfig(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveSourceConfig}
                  disabled={!testCaseData.operation || !testCaseData.sourceTable || (testCaseData.operation !== "ALL" && testCaseData.sourceColumns.length === 0)}
                >
                  Save Source Configuration
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Target Configuration Dialog */}
        <Dialog open={showTargetConfig} onOpenChange={setShowTargetConfig}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Configure Target</DialogTitle>
            </DialogHeader>
            <div className="space-y-6">
              {/* Operation Selection */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">1. Choose Operation</h4>
                <Select
                  value={testCaseData.operation}
                  onValueChange={(value) => setTestCaseData({ ...testCaseData, operation: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an operation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ALL (*)</SelectItem>
                    <SelectItem value="COUNT">COUNT</SelectItem>
                    <SelectItem value="SUM">SUM</SelectItem>
                    <SelectItem value="AVG">AVG</SelectItem>
                    <SelectItem value="MIN">MIN</SelectItem>
                    <SelectItem value="MAX">MAX</SelectItem>
                    <SelectItem value="GROUP BY">GROUP BY</SelectItem>
                    <SelectItem value="DISTINCT">DISTINCT</SelectItem>
                    <SelectItem value="WHERE">WHERE</SelectItem>
                    <SelectItem value="ORDER BY">ORDER BY</SelectItem>
                    <SelectItem value="JOIN">JOIN</SelectItem>
                    <SelectItem value="CONCAT">CONCAT</SelectItem>
                    <SelectItem value="Duplicate Check">Duplicate Check</SelectItem>
                    <SelectItem value="Null Check">Null Check</SelectItem>
                    <SelectItem value="Lookup">Lookup</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Table and Query Generation */}
              {testCaseData.operation && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm text-gray-900">2. Choose Target Table</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Select Target Table</label>
                      <Select
                        value={testCaseData.targetTable}
                        onValueChange={(value) => handleTableSelection(value, false)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select table" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableTables.map((table) => (
                            <SelectItem key={table} value={table}>{table}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Target Query</label>
                      <Textarea
                        value={testCaseData.targetQuery}
                        readOnly
                        rows={3}
                        placeholder="Query will be auto-generated"
                      />
                    </div>
                  </div>

                  {/* Column Selection and Additional Config */}
                  {targetTableColumns.length > 0 && testCaseData.operation !== "ALL" && (
                    <div className="space-y-4">
                      <h4 className="font-semibold text-sm text-gray-900">3. Configure Operation Details</h4>
                      <div>
                        <label className="block text-sm font-medium mb-2">Select Columns</label>
                        <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto">
                          {targetTableColumns.map((column) => (
                            <div key={column} className="flex items-center space-x-2">
                              <Checkbox
                                id={`target-${column}`}
                                checked={testCaseData.targetColumns.includes(column)}
                                onCheckedChange={(checked) => handleColumnSelection(column, false, checked as boolean)}
                              />
                              <label htmlFor={`target-${column}`} className="text-sm">{column}</label>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Operation-specific configurations */}
                      {testCaseData.operation === "ORDER BY" && testCaseData.targetColumns.length > 0 && (
                        <div>
                          <label className="block text-sm font-medium mb-2">Order Direction</label>
                          <Select
                            value={testCaseData.orderDirection}
                            onValueChange={(value: "ASC" | "DESC") => {
                              const newData = { ...testCaseData, orderDirection: value };
                              setTestCaseData(newData);
                              const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                              setTestCaseData({ ...newData, targetQuery: newQuery });
                            }}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ASC">ASC</SelectItem>
                              <SelectItem value="DESC">DESC</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {testCaseData.operation === "WHERE" && testCaseData.targetTable && (
                        <div className="space-y-3">
                          <label className="block text-sm font-medium">WHERE Condition</label>
                          <div className="grid grid-cols-3 gap-2">
                            <Select
                              value={testCaseData.whereColumn}
                              onValueChange={(value) => {
                                const newData = { ...testCaseData, whereColumn: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, targetQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Column" />
                              </SelectTrigger>
                              <SelectContent>
                                {targetTableColumns.map((column) => (
                                  <SelectItem key={column} value={column}>{column}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={testCaseData.whereOperator}
                              onValueChange={(value: "=" | "<" | ">" | "LIKE" | "IN") => {
                                const newData = { ...testCaseData, whereOperator: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, targetQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="=">=</SelectItem>
                                <SelectItem value="<">{`<`}</SelectItem>
                                <SelectItem value=">">{`>`}</SelectItem>
                                <SelectItem value="LIKE">LIKE</SelectItem>
                                <SelectItem value="IN">IN</SelectItem>
                              </SelectContent>
                            </Select>
                            <Input
                              placeholder={testCaseData.whereOperator === 'IN' ? "value1,value2,value3" : "Enter value"}
                              value={testCaseData.whereValue}
                              onChange={(e) => {
                                const newData = { ...testCaseData, whereValue: e.target.value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, targetQuery: newQuery });
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {testCaseData.operation === "JOIN" && testCaseData.targetTable && (
                        <div className="space-y-3">
                          <label className="block text-sm font-medium">JOIN Configuration</label>
                          <div className="grid grid-cols-2 gap-2">
                            <Select
                              value={testCaseData.joinType}
                              onValueChange={(value: "INNER" | "LEFT") => {
                                const newData = { ...testCaseData, joinType: value };
                                setTestCaseData(newData);
                                const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, targetQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="INNER">INNER JOIN</SelectItem>
                                <SelectItem value="LEFT">LEFT JOIN</SelectItem>
                              </SelectContent>
                            </Select>
                            <Select
                              value={testCaseData.joinTable}
                              onValueChange={(value) => {
                                const newData = { ...testCaseData, joinTable: value };
                                setTestCaseData(newData);
                                fetchTableColumns(value, false);
                                const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                setTestCaseData({ ...newData, targetQuery: newQuery });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Join Table" />
                              </SelectTrigger>
                              <SelectContent>
                                {availableTables.filter(table => table !== testCaseData.targetTable).map((table) => (
                                  <SelectItem key={table} value={table}>{table}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {testCaseData.joinTable && (
                            <div className="grid grid-cols-2 gap-2">
                              <Select
                                value={testCaseData.joinColumn1}
                                onValueChange={(value) => {
                                  const newData = { ...testCaseData, joinColumn1: value };
                                  setTestCaseData(newData);
                                  const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                  setTestCaseData({ ...newData, targetQuery: newQuery });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={`${testCaseData.targetTable} Column`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {targetTableColumns.map((column) => (
                                    <SelectItem key={column} value={column}>{column}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Select
                                value={testCaseData.joinColumn2}
                                onValueChange={(value) => {
                                  const newData = { ...testCaseData, joinColumn2: value };
                                  setTestCaseData(newData);
                                  const newQuery = generateQuery(testCaseData.targetTable, testCaseData.targetColumns, testCaseData.operation, newData);
                                  setTestCaseData({ ...newData, targetQuery: newQuery });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={`${testCaseData.joinTable} Column`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {targetTableColumns.map((column) => (
                                    <SelectItem key={column} value={column}>{column}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowTargetConfig(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveTargetConfig}
                  disabled={!testCaseData.operation || !testCaseData.targetTable || (testCaseData.operation !== "ALL" && testCaseData.targetColumns.length === 0)}
                >
                  Save Target Configuration
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Comparison Type Dialog */}
        <Dialog open={showComparisonConfig} onOpenChange={setShowComparisonConfig}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Select Comparison Type</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Select
                value={testCaseData.comparisonType}
                onValueChange={(value) => setTestCaseData({ ...testCaseData, comparisonType: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select comparison type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="equals">Equals</SelectItem>
                  <SelectItem value="notEquals">Not Equals</SelectItem>
                  <SelectItem value="rowByRow">Row-by-row</SelectItem>
                  <SelectItem value="columnMatch">Column match</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowComparisonConfig(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setShowComparisonConfig(false)} disabled={!testCaseData.comparisonType}>
                  Save Comparison Type
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Final Configuration Dialog */}
        <Dialog open={showFinalConfig} onOpenChange={setShowFinalConfig}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Test Case Details</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Test Case Name</label>
                <Input
                  placeholder="Enter test case name"
                  value={testCaseData.name}
                  onChange={(e) => setTestCaseData({ ...testCaseData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Description</label>
                <Textarea
                  placeholder="Enter description"
                  value={testCaseData.description}
                  onChange={(e) => setTestCaseData({ ...testCaseData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowFinalConfig(false)}>
                  Cancel
                </Button>
                <Button onClick={() => { handleCreateTestCase(); setShowFinalConfig(false); }} disabled={!testCaseData.name.trim()}>
                  Create Test Case
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
          <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/planning")}>
            Automation Planning
          </button>
          <span>/</span>
          <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/projects")}>
            Projects
          </button>
          <span>/</span>
          <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${currentProject?.id}`)}>
            {currentProject?.name}
          </button>
          <span>/</span>
          <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${currentProject?.id}/modules/${currentModule?.id}`)}>
            {currentModule?.name}
          </button>
          <span>/</span>
          <span>Development</span>
        </div>

        <Card className="rounded-lg border text-card-foreground shadow-sm bg-white backdrop-blur-sm border-gray-200">
          <div className="flex flex-col space-y-1.5 p-6">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center">
                <Code className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold tracking-tight text-2xl text-gray-900">Automation Development</h3>
                <p className="text-gray-600">Build and configure your automation test cases</p>
                <p className="text-sm text-blue-600 mt-1">
                  Working on: <span className="font-medium">{currentProject?.name}</span> / <span className="font-medium">{currentModule?.name}</span>
                </p>
              </div>
            </div>
          </div>
          <div className="p-6 pt-0 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Projects Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm cursor-pointer hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-blue-50 to-indigo-100 border-blue-200 hover:border-blue-300" onClick={() => navigate("/projects?readonly=true")}>
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                      <FolderOpen className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Projects</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Current project: {currentProject?.name}</p>
                  <p className="text-sm text-blue-600 font-medium">{currentProject?.description || 'No description'}</p>
                </div>
              </Card>

              {/* Modules Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm cursor-pointer hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-green-50 to-emerald-100 border-green-200 hover:border-green-300" onClick={() => setShowTestDialog(true)}>
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z"></path>
                      </svg>
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Modules</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Current module: {currentModule?.name || 'None'}</p>
                  <p className="text-sm text-green-600 font-medium">{currentModule?.description || 'No description'}</p>
                  <p className="text-xs text-green-500 font-semibold mt-3 italic">Click to create test case</p>
                </div>
              </Card>

              {/* Test Cases Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm cursor-pointer hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-purple-50 to-violet-100 border-purple-200 hover:border-purple-300">
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                      <TestTube className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Test Cases</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Create and manage test cases for data validation and automation.</p>
                  <Button
                    onClick={() => setShowTestDialog(true)}
                    className="bg-purple-500 hover:bg-purple-600"
                  >
                    Create Test Case
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-between mt-8">
          <Button variant="outline" size="lg" onClick={() => navigate(`/projects/${currentProject?.id}/modules/${currentModule?.id}`)}>
            Back to Test Cases
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Development;