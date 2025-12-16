import { useState, useEffect } from "react";
import OperationsPanel from "@/components/OperationsPanel";
import DataTable from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Play, Database, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProgressSteps } from "@/components/ProgressSteps";
import { useToast } from "@/hooks/use-toast";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";

const steps = [
  { id: 1, title: "Connect", description: "Connect databases" },
  { id: 2, title: "Test Case", description: "Define test case" },
  { id: 3, title: "Execute", description: "Run test and verify" },
];

const Operations = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    sourceConnection,
    targetConnection,
    selectedSourceTables,
    selectedTargetTables,
    sourceOperations,
    targetOperations,
    setSourceOperations,
    setTargetOperations
  } = useDatabase();
  const [sourceTableData, setSourceTableData] = useState<any[]>([]);
  const [targetTableData, setTargetTableData] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Fetch table data when "ALL" operation is selected for either source or target
  useEffect(() => {
    const fetchTableData = async () => {
      const shouldShowSourceData = sourceOperations.includes('all');
      const shouldShowTargetData = targetOperations.includes('all');

      if (!shouldShowSourceData && !shouldShowTargetData) {
        setSourceTableData([]);
        setTargetTableData([]);
        return;
      }

      setLoadingData(true);
      try {
        // First establish connections if not already connected
        if ((shouldShowSourceData || shouldShowTargetData) && !databaseService.getConnectedCredentials()) {
          if (shouldShowSourceData && sourceConnection) {
            await databaseService.connect(sourceConnection);
          } else if (shouldShowTargetData && targetConnection) {
            await databaseService.connect(targetConnection);
          }
        }

        const sourceData: any[] = [];
        const targetData: any[] = [];

        // Fetch data for all selected source tables if "ALL" is selected for source
        if (shouldShowSourceData && sourceConnection && selectedSourceTables.length > 0) {
          for (const tableName of selectedSourceTables) {
            try {
              const result = await databaseService.getTableData(sourceConnection, tableName, 50);
              sourceData.push(result);
            } catch (error) {
              console.error(`Failed to fetch data for source table ${tableName}:`, error);
            }
          }
        }

        // Fetch data for all selected target tables if "ALL" is selected for target
        if (shouldShowTargetData && targetConnection && selectedTargetTables.length > 0) {
          for (const tableName of selectedTargetTables) {
            try {
              const result = await databaseService.getTableData(targetConnection, tableName, 50);
              targetData.push(result);
            } catch (error) {
              console.error(`Failed to fetch data for target table ${tableName}:`, error);
            }
          }
        }

        setSourceTableData(sourceData);
        setTargetTableData(targetData);
      } catch (error) {
        console.error('Error fetching table data:', error);
        toast({
          title: "Error",
          description: "Failed to fetch table data. Please check your database connection.",
          variant: "destructive",
        });
      } finally {
        setLoadingData(false);
      }
    };

    fetchTableData();
  }, [sourceOperations, targetOperations, sourceConnection, targetConnection, selectedSourceTables, selectedTargetTables, toast]);

  const handleExecute = () => {
    const totalOperations = sourceOperations.length + targetOperations.length;
    toast({
      title: "Migration Started",
      description: `Executing ${totalOperations} operation(s) - Source: ${sourceOperations.length}, Target: ${targetOperations.length}`,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Progress Steps */}
        <div className="mb-12">
          <ProgressSteps steps={steps} currentStep={3} completedSteps={[1, 2]} />
        </div>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Configure Operations</h1>
          <p className="text-muted-foreground">
            Select and configure operations to transform your data during migration.
          </p>
        </div>

        {/* Source and Target Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Source Panel */}
          <Card className="relative overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-500 bg-white/95 backdrop-blur-sm border border-slate-200/60 rounded-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-indigo-50 opacity-30 rounded-2xl" />
            <div className="relative p-6">
              <div className="flex items-center gap-4 pb-4 border-b border-slate-200/60">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl opacity-20 blur-xl" />
                  <div className="relative p-3 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
                    <Database className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800 tracking-tight">Source Database</h3>
                  <p className="text-sm text-slate-600 mt-0.5">{sourceConnection?.database || 'Not connected'}</p>
                </div>
              </div>
              <div className="mt-4">
                {sourceOperations.includes('all') ? (
                  <div className="space-y-4">
                    <h4 className="font-semibold text-slate-700">Table Data Preview</h4>
                    {loadingData ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                        <span className="ml-2 text-sm text-slate-600">Loading data...</span>
                      </div>
                    ) : sourceTableData.length > 0 ? (
                      <div className="space-y-4 max-h-96 overflow-y-auto">
                        {sourceTableData.map((tableData, index) => (
                          <DataTable
                            key={index}
                            tableName={tableData.tableName}
                            columns={tableData.columns}
                            data={tableData.data}
                            maxRows={10}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No data available</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <h4 className="font-semibold text-slate-700 mb-2">Selected Tables ({selectedSourceTables.length})</h4>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {selectedSourceTables.length > 0 ? (
                        selectedSourceTables.map((table) => (
                          <Badge key={table} variant="secondary" className="mr-2 mb-1 text-xs">
                            {table}
                          </Badge>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500">No tables selected</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Target Panel */}
          <Card className="relative overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-500 bg-white/95 backdrop-blur-sm border border-slate-200/60 rounded-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 to-teal-50 opacity-30 rounded-2xl" />
            <div className="relative p-6">
              <div className="flex items-center gap-4 pb-4 border-b border-slate-200/60">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl opacity-20 blur-xl" />
                  <div className="relative p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg">
                    <Database className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800 tracking-tight">Target Database</h3>
                  <p className="text-sm text-slate-600 mt-0.5">{targetConnection?.database || 'Not connected'}</p>
                </div>
              </div>
              <div className="mt-4">
                {targetOperations.includes('all') ? (
                  <div className="space-y-4">
                    <h4 className="font-semibold text-slate-700">Table Data Preview</h4>
                    {loadingData ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
                        <span className="ml-2 text-sm text-slate-600">Loading data...</span>
                      </div>
                    ) : targetTableData.length > 0 ? (
                      <div className="space-y-4 max-h-96 overflow-y-auto">
                        {targetTableData.map((tableData, index) => (
                          <DataTable
                            key={index}
                            tableName={tableData.tableName}
                            columns={tableData.columns}
                            data={tableData.data}
                            maxRows={10}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No data available</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <h4 className="font-semibold text-slate-700 mb-2">Selected Tables ({selectedTargetTables.length})</h4>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {selectedTargetTables.length > 0 ? (
                        selectedTargetTables.map((table) => (
                          <Badge key={table} variant="secondary" className="mr-2 mb-1 text-xs">
                            {table}
                          </Badge>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500">No tables selected</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Operations Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Source Operations Panel */}
          <OperationsPanel
            type="source"
            onOperationsChange={setSourceOperations}
            selectedOperations={sourceOperations}
          />

          {/* Target Operations Panel */}
          <OperationsPanel
            type="target"
            onOperationsChange={setTargetOperations}
            selectedOperations={targetOperations}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate("/test-lab-operations")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Test Case
          </Button>
          <Button
            size="lg"
            disabled={sourceOperations.length === 0 && targetOperations.length === 0}
            onClick={handleExecute}
            className="gap-2"
          >
            <Play className="h-4 w-4" />
            Execute Migration
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Operations;
