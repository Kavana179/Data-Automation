import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, BarChart3, Database, TestTube, FileText, CheckCircle, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseContext";

const Result = () => {
  const navigate = useNavigate();
  const {
    sourceQueryResults,
    targetQueryResults,
    testLabQueryResults,
    sourceConnection,
    targetConnection,
    testReports,
    lastMigrationSummary
  } = useDatabase();
  const [currentPage, setCurrentPage] = useState(0);
  const reportsPerPage = 10;

  // Sort test reports by execution timestamp (most recent first)
  const sortedTestReports = [...testReports].sort((a, b) => 
    new Date(b.executionTimestamp).getTime() - new Date(a.executionTimestamp).getTime()
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Query Results</h1>
          <p className="text-muted-foreground">
            View the results from your executed queries.
          </p>
        </div>

        {/* Latest Migration */}
        {lastMigrationSummary && (
          <Card className="p-6 mb-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center">
                  <TestTube className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Latest migration</h2>
                  <p className="text-xs text-muted-foreground">
                    History ID: {lastMigrationSummary.historyId || lastMigrationSummary.id}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate("/migration")}
                >
                  Review migration
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/test-lab-operations")}
                >
                  Validate in Test Lab
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-muted-foreground">
              <div>
                <div className="text-[0.65rem] uppercase tracking-[0.2em] text-slate-400">Source</div>
                <p className="font-medium text-foreground">{lastMigrationSummary.sourceTable}</p>
              </div>
              <div>
                <div className="text-[0.65rem] uppercase tracking-[0.2em] text-slate-400">Target</div>
                <p className="font-medium text-foreground">{lastMigrationSummary.targetTable}</p>
              </div>
              <div>
                <div className="text-[0.65rem] uppercase tracking-[0.2em] text-slate-400">Rows migrated</div>
                <p className="font-medium text-foreground">{lastMigrationSummary.rowsMigrated}</p>
              </div>
              <div>
                <div className="text-[0.65rem] uppercase tracking-[0.2em] text-slate-400">Mappings</div>
                <p className="font-medium text-foreground">{lastMigrationSummary.columnMappings.length}</p>
              </div>
            </div>
            <div className="mt-4 text-xs text-muted-foreground grid grid-cols-1 md:grid-cols-2 gap-3">
              <p>Preview rows: {lastMigrationSummary.preview.length}</p>
              <p>Target snapshot rows: {lastMigrationSummary.targetSnapshot.length}</p>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Executed {new Date(lastMigrationSummary.timestamp).toLocaleString()}
            </p>
          </Card>
        )}

        {/* Test Reports */}
        {testReports.length > 0 && (
          <Card className="p-6 mb-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="h-12 w-12 rounded-lg bg-purple-100 flex items-center justify-center">
                <FileText className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Test Reports</h2>
                <p className="text-sm text-muted-foreground">
                  {testReports.length} test execution(s) recorded
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {sortedTestReports.slice(currentPage * reportsPerPage, (currentPage + 1) * reportsPerPage).map((report) => (
                <Card key={report.id} className="p-4 border">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                    <div>
                      <span className="font-medium text-sm text-muted-foreground">Project &gt; Module &gt; Testcase</span>
                      <p className="text-sm">{report.projectName} &gt; {report.moduleName} &gt; {report.testName}</p>
                    </div>
                    <div>
                      <span className="font-medium text-sm text-muted-foreground">Operation</span>
                      <p className="text-sm">{report.operation}</p>
                    </div>
                    <div>
                      <span className="font-medium text-sm text-muted-foreground">Status</span>
                      <div className="flex items-center gap-2">
                        {report.status === 'PASS' ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                        <span className={`text-sm font-medium ${
                          report.status === 'PASS' ? 'text-green-700' : 'text-red-700'
                        }`}>
                          {report.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <span className="font-medium text-sm text-muted-foreground">SQL Executed</span>
                      <pre className="text-xs bg-muted p-2 rounded mt-1 overflow-x-auto">{report.sqlExecuted}</pre>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="font-medium text-sm text-muted-foreground">Source Result</span>
                        <div className="text-xs bg-blue-50 p-2 rounded mt-1 max-h-20 overflow-y-auto">
                          {typeof report.sourceResult === 'object' ? JSON.stringify(report.sourceResult, null, 2) : String(report.sourceResult)}
                        </div>
                      </div>
                      <div>
                        <span className="font-medium text-sm text-muted-foreground">Target Result</span>
                        <div className="text-xs bg-green-50 p-2 rounded mt-1 max-h-20 overflow-y-auto">
                          {typeof report.targetResult === 'object' ? JSON.stringify(report.targetResult, null, 2) : String(report.targetResult)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Executed: {new Date(report.executionTimestamp).toLocaleString()}</span>
                    {report.errorLog && (
                      <span className="text-red-600">Error: {report.errorLog}</span>
                    )}
                  </div>
                </Card>
              ))}

              {/* Pagination */}
              {sortedTestReports.length > reportsPerPage && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Page {currentPage + 1} of {Math.ceil(sortedTestReports.length / reportsPerPage)}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                      disabled={currentPage === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(Math.ceil(sortedTestReports.length / reportsPerPage) - 1, prev + 1))}
                      disabled={currentPage >= Math.ceil(sortedTestReports.length / reportsPerPage) - 1}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        )}
  
          {/* Query Results */}
          {(sourceQueryResults.length > 0 || targetQueryResults.length > 0) && (
            <Card className="p-6 mb-8">
              <div className="flex items-center gap-4 mb-6">
                <div className="h-12 w-12 rounded-lg bg-green-100 flex items-center justify-center">
                  <Database className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Query Results</h2>
                  <p className="text-sm text-muted-foreground">
                    Results from executed queries in Query Builder.
                  </p>
                </div>
              </div>
  
              <div className="space-y-4">
                {sourceQueryResults.length > 0 && (
                  <div>
                    <h3 className="font-medium text-sm text-muted-foreground mb-2">Source Query Results ({sourceQueryResults.length} rows)</h3>
                    <div className="max-h-64 overflow-y-auto">
                      <pre className="text-xs bg-muted p-2 rounded">{JSON.stringify(sourceQueryResults, null, 2)}</pre>
                    </div>
                  </div>
                )}
                {targetQueryResults.length > 0 && (
                  <div>
                    <h3 className="font-medium text-sm text-muted-foreground mb-2">Target Query Results ({targetQueryResults.length} rows)</h3>
                    <div className="max-h-64 overflow-y-auto">
                      <pre className="text-xs bg-muted p-2 rounded">{JSON.stringify(targetQueryResults, null, 2)}</pre>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}
  
          {/* Summary */}
        {testReports.length > 0 && (
          <Card className="p-6 mb-8">
            <h3 className="text-lg font-semibold mb-4">Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium">Total Tests:</span> {testReports.length}
              </div>
              <div>
                <span className="font-medium text-green-700">Passed:</span> {testReports.filter(r => r.status === 'PASS').length}
              </div>
              <div>
                <span className="font-medium text-red-700">Failed:</span> {testReports.filter(r => r.status !== 'PASS').length}
              </div>
            </div>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={() => navigate("/")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
          {/* <Button onClick={() => navigate("/operations")}>
            Go to Operations
          </Button> */}
        </div>
      </div>
    </div>
  );
};

export default Result;
