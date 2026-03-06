import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Play, TestTube, Database, CheckCircle, XCircle, Loader2 } from "lucide-react";
import DataPreview from "@/components/DataPreview";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";
import { tryCustomerIdComparison } from "@/lib/comparison";
import { useToast } from "@/hooks/use-toast";

interface TestCaseOption {
  id: string;
  name: string;
  testCaseId: string;
  projectId: string;
  moduleId: string;
  projectName: string;
  moduleName: string;
  sourceQuery: string;
  targetQuery: string;
  description: string;
  hasQueries: boolean;
}

const TestLabOperations = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { projects, sourceConnection, targetConnection, addTestReport, lastMigrationSummary } = useDatabase();
  const preselectedTestCaseId = searchParams.get("testCaseId") || "";

  const fromTestCases = searchParams.get('from') === 'testcases';
  const projectId = searchParams.get('projectId');
  const moduleId = searchParams.get('moduleId');

  const [testCases, setTestCases] = useState<TestCaseOption[]>([]);
  const [selectedTestCaseId, setSelectedTestCaseId] = useState<string>('');
  const [selectedTestCase, setSelectedTestCase] = useState<TestCaseOption | null>(null);

  // Execution state
  const [executing, setExecuting] = useState(false);
  const [executionResults, setExecutionResults] = useState<{
    sourceResult: any;
    targetResult: any;
    comparison: {
      status: 'PASS' | 'FAIL';
      executionTimestamp: string;
      error?: string;
      differences?: string[];
    };
  } | null>(null);
  const [validatingLatestMigration, setValidatingLatestMigration] = useState(false);

  useEffect(() => {
    const readyCases: TestCaseOption[] = [];
    const draftCases: TestCaseOption[] = [];

    projects.forEach(project => {
      project.modules.forEach(module => {
        module.testCases.forEach(testCase => {
          const hasQueries = Boolean(
            (testCase.sourceQuery && testCase.targetQuery) ||
            testCase.lastMigrationTimestamp ||
            testCase.migrationHistoryId
          );
          const option: TestCaseOption = {
            id: testCase.id,
            name: testCase.name,
            testCaseId: testCase.testCaseId,
            projectId: project.id,
            moduleId: module.id,
            projectName: project.name,
            moduleName: module.name,
            sourceQuery: testCase.sourceQuery || "",
            targetQuery: testCase.targetQuery || "",
            description: testCase.description,
            hasQueries
          };

          if (hasQueries) {
            readyCases.push(option);
          } else {
            draftCases.push(option);
          }
        });
      });
    });

    setTestCases([...readyCases, ...draftCases]);
  }, [projects]);

  useEffect(() => {
    // Update selected test case when selection changes
    const testCase = testCases.find(tc => tc.id === selectedTestCaseId);
    setSelectedTestCase(testCase || null);
    setExecutionResults(null); // Clear previous results
  }, [selectedTestCaseId, testCases]);

  useEffect(() => {
    if (!preselectedTestCaseId || selectedTestCaseId) return;
    if (testCases.some(tc => tc.id === preselectedTestCaseId)) {
      setSelectedTestCaseId(preselectedTestCaseId);
    }
  }, [preselectedTestCaseId, selectedTestCaseId, testCases]);

  const executeTestCase = async () => {
    if (!selectedTestCase) return;

    if (!selectedTestCase.hasQueries || !selectedTestCase.sourceQuery || !selectedTestCase.targetQuery) {
      toast({
        title: "Incomplete test case",
        description: "Please configure both source and target queries before running this test.",
        variant: "destructive",
      });
      return;
    }

    if (!sourceConnection || !targetConnection) {
      toast({
        title: "Database disconnected",
        description: "Connect to both databases before running the test.",
        variant: "destructive",
      });
      return;
    }

    setExecuting(true);
    setExecutionResults(null);

    try {
      const startTime = Date.now();

      // Execute source query
      const sourceResults = await databaseService.executeQuery(sourceConnection, selectedTestCase.sourceQuery);

      // Execute target query
      const targetResults = await databaseService.executeQuery(targetConnection, selectedTestCase.targetQuery);

      const executionTime = Date.now() - startTime;

      // Compare results
      const comparison = compareResults(sourceResults, targetResults);

      const results = {
        sourceResult: sourceResults,
        targetResult: targetResults,
        comparison: {
          ...comparison,
          executionTimestamp: new Date().toISOString()
        }
      };

      setExecutionResults(results);

      // Store in test reports
      addTestReport({
        testName: selectedTestCase.name,
        projectName: selectedTestCase.projectName,
        moduleName: selectedTestCase.moduleName,
        operation: 'Test Execution',
        sqlExecuted: `Source: ${selectedTestCase.sourceQuery}\nTarget: ${selectedTestCase.targetQuery}`,
        sourceResult: sourceResults,
        targetResult: targetResults,
        status: comparison.status,
        executionTimestamp: results.comparison.executionTimestamp,
        errorLog: comparison.error,
        testCaseId: selectedTestCase.testCaseId
      });

      toast({
        title: "Test Execution Completed",
        description: `Status: ${comparison.status} | Execution time: ${executionTime}ms`,
      });

    } catch (error) {
      console.error('Test execution failed:', error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";

      const results = {
        sourceResult: null,
        targetResult: null,
        comparison: {
          status: 'FAIL' as const,
          executionTimestamp: new Date().toISOString(),
          error: errorMessage
        }
      };

      setExecutionResults(results);

      // Store failed test report
      addTestReport({
        testName: selectedTestCase.name,
        projectName: selectedTestCase.projectName,
        moduleName: selectedTestCase.moduleName,
        operation: 'Test Execution',
        sqlExecuted: `Source: ${selectedTestCase.sourceQuery}\nTarget: ${selectedTestCase.targetQuery}`,
        sourceResult: null,
        targetResult: null,
        status: 'FAIL',
        executionTimestamp: results.comparison.executionTimestamp,
        errorLog: errorMessage,
        testCaseId: selectedTestCase.testCaseId
      });

      toast({
        title: "Test Execution Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setExecuting(false);
    }
  };

  const validateLatestMigration = () => {
    if (!lastMigrationSummary) return;

    setValidatingLatestMigration(true);

    try {
      const previewResults = {
        data: lastMigrationSummary.preview,
        rowCount: lastMigrationSummary.preview.length
      };

      const snapshotResults = {
        data: lastMigrationSummary.targetSnapshot,
        rowCount: lastMigrationSummary.targetSnapshot.length
      };

      const comparison = compareResults(previewResults, snapshotResults);

      const results = {
        sourceResult: previewResults,
        targetResult: snapshotResults,
        comparison: {
          ...comparison,
          executionTimestamp: new Date().toISOString()
        }
      };

      setExecutionResults(results);

      addTestReport({
        testName: `Migration Validation: ${lastMigrationSummary.sourceTable} → ${lastMigrationSummary.targetTable}`,
        projectName: 'Migration Workflow',
        moduleName: 'Latest Migration',
        operation: 'Migration Validation',
        sqlExecuted: `Preview rows vs target snapshot (${lastMigrationSummary.historyId || 'migration'})`,
        sourceResult: previewResults,
        targetResult: snapshotResults,
        status: comparison.status,
        executionTimestamp: results.comparison.executionTimestamp,
        errorLog: comparison.error,
        testCaseId: lastMigrationSummary.historyId
      });

      toast({
        title: `Migration Validation ${comparison.status}`,
        description: `Compared ${previewResults.rowCount} preview rows with ${snapshotResults.rowCount} target rows.`,
      });
    } catch (error) {
      console.error('Migration validation failed:', error);
      toast({
        title: "Migration Validation Failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setValidatingLatestMigration(false);
    }
  };

  const compareResults = (sourceResults: any, targetResults: any) => {
    const timestamp = new Date().toISOString();
    const customerComparison = tryCustomerIdComparison(sourceResults?.data ?? [], targetResults?.data ?? []);
    if (customerComparison) {
      return {
        ...customerComparison,
        executionTimestamp: timestamp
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
          status: status as 'PASS' | 'FAIL',
          differences: status === 'FAIL' ? [`Source: ${sourceValue}, Target: ${targetValue}`] : undefined
        };
      }

      // For multi-row results, compare row counts and data
      if (sourceResults.rowCount !== targetResults.rowCount) {
        return {
          status: 'FAIL' as const,
          error: `Row count mismatch: Source (${sourceResults.rowCount}) vs Target (${targetResults.rowCount})`,
          differences: [`Row count: Source ${sourceResults.rowCount}, Target ${targetResults.rowCount}`]
        };
      }

      // Compare data arrays
      const sourceData = JSON.stringify(sourceResults.data);
      const targetData = JSON.stringify(targetResults.data);

      const status = sourceData === targetData ? 'PASS' : 'FAIL';

      let differences: string[] = [];
      if (status === 'FAIL') {
        // Find specific differences
        for (let i = 0; i < Math.min(sourceResults.data.length, targetResults.data.length); i++) {
          if (JSON.stringify(sourceResults.data[i]) !== JSON.stringify(targetResults.data[i])) {
            differences.push(`Row ${i + 1}: Source ${JSON.stringify(sourceResults.data[i])}, Target ${JSON.stringify(targetResults.data[i])}`);
          }
        }
      }

      return {
        status: status as 'PASS' | 'FAIL',
        differences: differences.length > 0 ? differences : undefined
      };

    } catch (error) {
      return {
        status: 'FAIL' as const,
        differences: undefined,
        error: error instanceof Error ? error.message : 'Comparison failed'
      };

    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <TestTube className="h-8 w-8 text-orange-600" />
            <h1 className="text-3xl font-bold text-foreground">Test Lab Execution</h1>
          </div>
          <p className="text-muted-foreground">
            Execute saved test cases and compare source vs target database results.
          </p>
        </div>

        {/* Latest Migration Snapshot */}
        {lastMigrationSummary ? (
          <Card className="p-6 mb-6 bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <TestTube className="h-4 w-4" />
                Latest Migration ({new Date(lastMigrationSummary.timestamp).toLocaleString()})
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={validateLatestMigration}
                disabled={validatingLatestMigration}
                className="gap-2"
              >
                {validatingLatestMigration ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validating...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Validate Latest Migration
                  </>
                )}
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm text-muted-foreground">
              <div>
                <div className="text-xs uppercase tracking-wide">Source</div>
                <div className="font-medium text-foreground">{lastMigrationSummary.sourceTable}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide">Target</div>
                <div className="font-medium text-foreground">{lastMigrationSummary.targetTable}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide">Rows Migrated</div>
                <div className="font-medium text-foreground">{lastMigrationSummary.rowsMigrated}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide">Mappings</div>
                <div className="font-medium text-foreground">{lastMigrationSummary.columnMappings.length}</div>
              </div>
            </div>
            <div className="mt-4 text-xs text-muted-foreground space-y-1">
              <p>
                Preview rows: {lastMigrationSummary.preview.length} •
                Target snapshot: {lastMigrationSummary.targetSnapshot.length}
              </p>
              <p className="text-foreground">ID: {lastMigrationSummary.historyId || lastMigrationSummary.id}</p>
            </div>
          </Card>
        ) : (
          <Card className="p-6 mb-6 border border-dashed border-slate-300 text-slate-600 text-sm">
            Run a migration first to unlock the automated validation workflow in this lab.
          </Card>
        )}

        {/* Test Case Selection */}
        <Card className="p-6 mb-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Test Case</label>
              <Select value={selectedTestCaseId} onValueChange={setSelectedTestCaseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a test case to execute" />
                </SelectTrigger>
                <SelectContent>
                {testCases.map((testCase) => (
                  <SelectItem key={testCase.id} value={testCase.id}>
                    {testCase.testCaseId} - {testCase.name} ({testCase.projectName} / {testCase.moduleName})
                    {!testCase.hasQueries && " (needs queries)"}
                  </SelectItem>
                ))}
                </SelectContent>
              </Select>
            </div>

            {selectedTestCase && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Project:</span> {selectedTestCase.projectName}
                  </div>
                  <div>
                    <span className="font-medium">Module:</span> {selectedTestCase.moduleName}
                  </div>
                  <div>
                    <span className="font-medium">Test Case ID:</span> {selectedTestCase.testCaseId}
                  </div>
                  <div>
                    <span className="font-medium">Name:</span> {selectedTestCase.name}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <p className="text-sm text-muted-foreground">{selectedTestCase.description}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Source Query</label>
                    <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">{selectedTestCase.sourceQuery}</pre>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Target Query</label>
                    <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">{selectedTestCase.targetQuery}</pre>
                  </div>
                </div>
                {!selectedTestCase.hasQueries && (
                  <p className="text-xs text-amber-600">
                    This test case is still a draft. Once the migration generates source and target queries you can
                    execute it here.
                  </p>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Execution Results */}
        {executionResults && (
          <Card className="p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Execution Results</h3>
              <div className={`flex items-center gap-2 text-sm font-medium px-3 py-1 rounded-full ${
                executionResults.comparison.status === 'PASS'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {executionResults.comparison.status === 'PASS' ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {executionResults.comparison.status}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4">
              <DataPreview
                title="Source Result"
                data={executionResults.sourceResult?.data ?? []}
              />
              <DataPreview
                title="Target Result"
                data={executionResults.targetResult?.data ?? []}
              />
            </div>

            {executionResults.comparison.error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                <h4 className="font-medium text-sm text-red-800 mb-1">Error Details</h4>
                <p className="text-sm text-red-700">{executionResults.comparison.error}</p>
              </div>
            )}

            {executionResults.comparison.differences && executionResults.comparison.differences.length > 0 && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <h4 className="font-medium text-sm text-yellow-800 mb-2">Differences Found</h4>
                <ul className="text-sm text-yellow-700 space-y-1">
                  {executionResults.comparison.differences.map((diff, index) => (
                    <li key={index}>• {diff}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 text-xs text-muted-foreground">
              Executed at: {new Date(executionResults.comparison.executionTimestamp).toLocaleString()}
            </div>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              if (fromTestCases && projectId && moduleId) {
                navigate(`/projects/${projectId}/modules/${moduleId}`);
              } else {
                navigate("/");
              }
            }}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            {fromTestCases ? "Back to Test Cases" : "Back to Home"}
          </Button>
          <Button
            size="lg"
            disabled={
              !selectedTestCase ||
              executing ||
              !sourceConnection ||
              !targetConnection ||
              !selectedTestCase.hasQueries
            }
            onClick={executeTestCase}
            className="gap-2"
          >
            {executing ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Executing Test...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Execute Test Case
              </>
            )}
          </Button>
        </div>

        {/* Connection Status */}
        {(!sourceConnection || !targetConnection) && (
          <Card className="p-4 mt-6 bg-yellow-50 border-yellow-200">
            <div className="flex items-center gap-2 text-yellow-800">
              <Database className="h-4 w-4" />
              <span className="text-sm">
                Both source and target databases must be connected to execute test cases.
                {!sourceConnection && " Source database not connected."}
                {!targetConnection && " Target database not connected."}
              </span>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default TestLabOperations;
