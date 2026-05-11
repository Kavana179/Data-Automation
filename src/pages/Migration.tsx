import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Play, Database, ArrowRight, Split, Plus, Trash2, Settings, Loader2, CheckCircle, AlertTriangle, Table as TableIcon, TestTube } from "lucide-react";
import { useDatabase, MigrationSummary } from "@/lib/DatabaseContext";
import { databaseService, MigrationHistoryItem } from "@/lib/database";
import { useToast } from "@/hooks/use-toast";
import DataTable from "@/components/DataTable";

interface ColumnMapping {
  id: string;
  sourceColumn: string;
  targetColumn: string;
  transform?: {
    type: 'split' | 'concat' | 'uppercase' | 'lowercase' | 'trim' | 'substring' | 'typecast' | 'constant' | 'conditional' | 'filter' | 'aggregate';
    [key: string]: any;
  };
}

interface TableSchema {
  tableName: string;
  columns: { name: string; type: string }[];
}

const transformTypes = [
  { value: "none", label: "No Transformation", icon: "=" },
  { value: "split", label: "Split", icon: "Split" },
  { value: "concat", label: "Concatenate", icon: "++" },
  { value: "uppercase", label: "Uppercase", icon: "AA" },
  { value: "lowercase", label: "Lowercase", icon: "aa" },
  { value: "trim", label: "Trim", icon: "[]" },
  { value: "substring", label: "Substring", icon: "..." },
  { value: "typecast", label: "Type Cast", icon: "T" },
  { value: "constant", label: "Constant Value", icon: "#" },
  { value: "sort_asc", label: "Sort Ascending", icon: "↑" },
  { value: "sort_desc", label: "Sort Descending", icon: "↓" },
  { value: "filter", label: "Filter", icon: "F" },
  { value: "aggregate", label: "Aggregation", icon: "Σ" },
];

const statusBadgeStyles: Record<MigrationHistoryItem['status'], string> = {
  success: "bg-emerald-100 text-emerald-700",
  error: "bg-rose-100 text-rose-700",
  no_data: "bg-amber-100 text-amber-700",
};

const Migration = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { sourceConnection, targetConnection, setLastMigrationSummary, projects, updateTestCase } = useDatabase();

  const [sourceTables, setSourceTables] = useState<string[]>([]);
  const [targetTables, setTargetTables] = useState<string[]>([]);
  
  const [selectedSourceTable, setSelectedSourceTable] = useState<string>("");
  const [selectedTargetTable, setSelectedTargetTable] = useState<string>("");
  
  const [sourceSchema, setSourceSchema] = useState<TableSchema | null>(null);
  const [targetSchema, setTargetSchema] = useState<TableSchema | null>(null);
  
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);
  const [loading, setLoading] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<any>(null);
  const [transformationPreview, setTransformationPreview] = useState<any[]>([]);
  const [targetSnapshot, setTargetSnapshot] = useState<any[]>([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [clearTarget, setClearTarget] = useState(false);
  const [migrationHistory, setMigrationHistory] = useState<MigrationHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [linkedTestCaseId, setLinkedTestCaseId] = useState(searchParams.get('testCaseId') || "");

  useEffect(() => {
    setLinkedTestCaseId(searchParams.get('testCaseId') || "");
  }, [searchParams]);

  const allTestCases = projects.flatMap((project) =>
    project.modules.flatMap((module) =>
      module.testCases.map((testCase) => ({
        ...testCase,
        projectId: project.id,
        projectName: project.name,
        moduleId: module.id,
        moduleName: module.name
      }))
    )
  );

  const linkedTestCaseRecord = allTestCases.find(tc => tc.id === linkedTestCaseId);

  // Load tables when connections change
  useEffect(() => {
    const loadTables = async () => {
      setLoadingTables(true);
      try {
        if (sourceConnection) {
          const tables = await databaseService.getTables(sourceConnection);
          setSourceTables(tables);
        }
        if (targetConnection) {
          const tables = await databaseService.getTables(targetConnection);
          setTargetTables(tables);
        }
      } catch (error) {
        console.error("Error loading tables:", error);
        toast({
          title: "Error",
          description: "Failed to load tables. Please check your database connections.",
          variant: "destructive",
        });
      } finally {
        setLoadingTables(false);
      }
    };
    loadTables();
  }, [sourceConnection, targetConnection]);

  // Load schema when table is selected
  useEffect(() => {
    const loadSchema = async () => {
      if (selectedSourceTable && sourceConnection) {
        try {
          const schema = await databaseService.getTableSchema(sourceConnection, selectedSourceTable);
          setSourceSchema(schema);
        } catch (error) {
          console.error("Error loading source schema:", error);
        }
      }
      if (selectedTargetTable && targetConnection) {
        try {
          const schema = await databaseService.getTableSchema(targetConnection, selectedTargetTable);
          setTargetSchema(schema);
        } catch (error) {
          console.error("Error loading target schema:", error);
        }
      }
    };
    loadSchema();
  }, [selectedSourceTable, selectedTargetTable, sourceConnection, targetConnection]);

  const loadMigrationHistory = async () => {
    setHistoryLoading(true);
    try {
      const result = await databaseService.getMigrationHistory();
      setMigrationHistory(result.history || []);
    } catch (error) {
      console.error("Error loading migration history:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadMigrationHistory();
  }, []);

  // Auto-suggest column mappings when both schemas are loaded
  useEffect(() => {
    if (sourceSchema && targetSchema && columnMappings.length === 0) {
      const suggestions: ColumnMapping[] = [];
      
      // Try to match columns by name
      sourceSchema.columns.forEach((sourceCol) => {
        const matchingTargetCol = targetSchema.columns.find(
          (targetCol) => targetCol.name.toLowerCase() === sourceCol.name.toLowerCase()
        );
        
        if (matchingTargetCol) {
          suggestions.push({
            id: `mapping-${sourceCol.name}-${matchingTargetCol.name}`,
            sourceColumn: sourceCol.name,
            targetColumn: matchingTargetCol.name,
          });
        }
      });
      
      // Add remaining target columns that weren't matched
      const matchedTargetCols = suggestions.map((s) => s.targetColumn);
      targetSchema.columns.forEach((targetCol) => {
        if (!matchedTargetCols.includes(targetCol.name)) {
          // Check if there's a partial match (e.g., FullName -> FirstName/LastName)
          const sourceCol = sourceSchema.columns.find(
            (s) => s.name.toLowerCase().includes(targetCol.name.toLowerCase()) ||
                   targetCol.name.toLowerCase().includes(s.name.toLowerCase())
          );
          if (sourceCol) {
            suggestions.push({
              id: `mapping-${sourceCol.name}-${targetCol.name}`,
              sourceColumn: sourceCol.name,
              targetColumn: targetCol.name,
            });
          }
        }
      });
      
      if (suggestions.length > 0) {
        setColumnMappings(suggestions);
      }
    }
  }, [sourceSchema, targetSchema]);

  const addMapping = () => {
    // Only add mapping if schemas are loaded
    if (!sourceSchema || !targetSchema || sourceSchema.columns.length === 0 || targetSchema.columns.length === 0) {
      toast({
        title: "Error",
        description: "Please select both source and target tables first.",
        variant: "destructive",
      });
      return;
    }
    
    setColumnMappings([
      ...columnMappings,
      {
        id: `mapping-${Date.now()}`,
        sourceColumn: sourceSchema.columns[0]?.name || "",
        targetColumn: targetSchema.columns[0]?.name || "",
      },
    ]);
  };

  const removeMapping = (id: string) => {
    setColumnMappings(columnMappings.filter((m) => m.id !== id));
  };

  const getDefaultSplitPartIndex = (targetColumn: string) => {
    return targetColumn.toLowerCase().includes("last") ? 1 : 0;
  };

  const updateMapping = (id: string, field: keyof ColumnMapping, value: any) => {
    setColumnMappings(
      columnMappings.map((m) => {
        if (m.id !== id) return m;

        const updated = { ...m, [field]: value } as ColumnMapping;

        if (
          field === "targetColumn" &&
          updated.transform?.type === "split" &&
          (updated.transform.partIndex === undefined || updated.transform.partIndex === null)
        ) {
          updated.transform = {
            ...updated.transform,
            partIndex: getDefaultSplitPartIndex(String(value || "")),
          };
        }

        return updated;
      })
    );
  };

  const updateTransform = (id: string, transform: any) => {
    setColumnMappings(
      columnMappings.map((m) =>
        m.id === id ? { ...m, transform } : m
      )
    );
  };

  const executeMigration = async () => {
    if (!sourceConnection || !targetConnection) {
      toast({
        title: "Error",
        description: "Please connect to both source and target databases",
        variant: "destructive",
      });
      return;
    }

    if (!selectedSourceTable || !selectedTargetTable || columnMappings.length === 0) {
      toast({
        title: "Error",
        description: "Please select tables and add at least one column mapping",
        variant: "destructive",
      });
      return;
    }

    setMigrating(true);
    setMigrationResult(null);

    try {
      const result = await databaseService.executeMigration(sourceConnection, {
        sourceTable: selectedSourceTable,
        targetTable: selectedTargetTable,
        columnMappings: columnMappings.map(({ sourceColumn, targetColumn, transform }) => ({
          sourceColumn,
          targetColumn,
          transform: transform ? {
            type: transform.type as 'split' | 'concat' | 'uppercase' | 'lowercase' | 'trim' | 'substring' | 'typecast' | 'constant' | 'conditional' | 'filter' | 'aggregate',
            ...transform
          } : undefined,
        })),
        batchSize: 100,
        clearTarget: clearTarget,
      });

      const previewData = result.migratedData || [];
      setTransformationPreview(previewData);
      setMigrationResult(result);

      // Fetch the migrated data from target table (snapshot)
      const migratedRows = await databaseService.executeQuery(targetConnection, `SELECT TOP 100 * FROM [${selectedTargetTable}]`);
      const latestTargetSnapshot = migratedRows.data || [];
      setTargetSnapshot(latestTargetSnapshot);

      const preparedMappings = columnMappings.map(({ sourceColumn, targetColumn, transform }) => ({
        sourceColumn,
        targetColumn,
        transform
      }));

      const sourceSchemaColumns = new Set((sourceSchema?.columns || []).map((c) => c.name));
      const targetSchemaColumns = new Set((targetSchema?.columns || []).map((c) => c.name));

      const sourceColumns = [
        ...new Set(
          columnMappings
            .flatMap((mapping) => {
              const base = mapping.sourceColumn;
              const extra =
                mapping.transform?.columns && Array.isArray(mapping.transform.columns)
                  ? mapping.transform.columns.filter((col) => sourceSchemaColumns.has(col))
                  : [];
              return [base, ...extra];
            })
            .filter((col): col is string => Boolean(col) && sourceSchemaColumns.has(col))
        ),
      ];
      const targetColumns = [
        ...new Set(
          columnMappings
            .map((mapping) => mapping.targetColumn)
            .filter((col): col is string => Boolean(col) && targetSchemaColumns.has(col))
        ),
      ];
      const sourceQuery = sourceColumns.length
        ? `SELECT ${sourceColumns.map((col) => `[${col}]`).join(", ")} FROM [${selectedSourceTable}]`
        : `SELECT * FROM [${selectedSourceTable}]`;
      const targetQuery = targetColumns.length
        ? `SELECT ${targetColumns.map((col) => `[${col}]`).join(", ")} FROM [${selectedTargetTable}]`
        : `SELECT * FROM [${selectedTargetTable}]`;

      const migrationSummary: MigrationSummary = {
        id: result.historyId || `migration-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sourceTable: result.sourceTable,
        targetTable: result.targetTable,
        rowsMigrated: result.rowsMigrated,
        columnMappings: preparedMappings,
        preview: previewData,
        targetSnapshot: latestTargetSnapshot,
        historyId: result.historyId
      };

      setLastMigrationSummary(migrationSummary);

      if (linkedTestCaseRecord) {
        updateTestCase(
          linkedTestCaseRecord.projectId,
          linkedTestCaseRecord.moduleId,
          linkedTestCaseRecord.id,
          {
            migrationHistoryId: migrationSummary.historyId,
            lastMigrationTimestamp: migrationSummary.timestamp,
            lastMigrationPreview: migrationSummary.preview,
            lastMigrationTargetSnapshot: migrationSummary.targetSnapshot,
            sourceTable: selectedSourceTable,
            targetTable: selectedTargetTable,
            sourceColumns,
            targetColumns,
            sourceQuery,
            targetQuery
          }
        );
      }

      toast({
        title: "Migration Successful",
        description: `Migrated ${result.rowsMigrated} rows from ${selectedSourceTable} to ${selectedTargetTable}`,
      });
    } catch (error) {
      console.error("Migration error:", error);
      toast({
        title: "Migration Failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setMigrating(false);
      loadMigrationHistory();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Data Migration</h1>
          <p className="text-muted-foreground">
            Migrate and transform data from source to target database with column mapping.
          </p>
        </div>

        {/* Connection Status */}
        {(!sourceConnection || !targetConnection) && (
          <Card className="p-4 mb-6 bg-yellow-50 border-yellow-200">
            <div className="flex items-center gap-2 text-yellow-800">
              <Database className="h-4 w-4" />
              <span className="text-sm">
                {!sourceConnection && " Source database not connected. "}
                {!targetConnection && " Target database not connected. "}
                Please connect to both databases in the Connections page.
              </span>
            </div>
          </Card>
        )}

        {/* Table Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              Source Table
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Source Table</Label>
                <Select value={selectedSourceTable} onValueChange={(value) => {
                  setSelectedSourceTable(value);
                  setSourceSchema(null);
                  setColumnMappings([]);
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder={loadingTables ? "Loading..." : "Choose a source table"} />
                  </SelectTrigger>
                  <SelectContent>
                    {sourceTables.map((table) => (
                      <SelectItem key={table} value={table}>
                        {table}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {sourceSchema && (
                <div className="space-y-2">
                  <Label>Source Columns</Label>
                  <div className="p-3 bg-muted rounded-md max-h-32 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-2">
                      {sourceSchema.columns.map((col) => (
                        <div key={col.name} className="text-xs">
                          <span className="font-medium">{col.name}</span>
                          <span className="text-muted-foreground ml-1">({col.type})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-600" />
              Target Table
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Target Table</Label>
                <Select value={selectedTargetTable} onValueChange={(value) => {
                  setSelectedTargetTable(value);
                  setTargetSchema(null);
                  setColumnMappings([]);
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder={loadingTables ? "Loading..." : "Choose a target table"} />
                  </SelectTrigger>
                  <SelectContent>
                    {targetTables.map((table) => (
                      <SelectItem key={table} value={table}>
                        {table}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {targetSchema && (
                <div className="space-y-2">
                  <Label>Target Columns</Label>
                  <div className="p-3 bg-muted rounded-md max-h-32 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-2">
                      {targetSchema.columns.map((col) => (
                        <div key={col.name} className="text-xs">
                          <span className="font-medium">{col.name}</span>
                          <span className="text-muted-foreground ml-1">({col.type})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Linked Test Case */}
        <Card className="p-6 mb-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <TestTube className="h-5 w-5 text-blue-600" />
                Link Test Case (optional)
              </h3>
              {linkedTestCaseRecord && (
                <span className="text-xs text-muted-foreground">
                  Currently linked to <strong>{linkedTestCaseRecord.testCaseId}</strong>
                </span>
              )}
            </div>
            <Select value={linkedTestCaseId} onValueChange={setLinkedTestCaseId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a test case to tie this migration to" />
              </SelectTrigger>
              <SelectContent>
                {allTestCases.map((testCase) => (
                  <SelectItem key={testCase.id} value={testCase.id}>
                    {testCase.projectName} / {testCase.moduleName} - {testCase.testCaseId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {linkedTestCaseRecord && (
              <div className="text-xs text-muted-foreground">
                Last linked migration: {linkedTestCaseRecord.lastMigrationTimestamp || "Not run yet"} | Rows previewed: {linkedTestCaseRecord.lastMigrationPreview?.length ?? 0}
              </div>
            )}
          </div>
        </Card>

        {/* Column Mappings */}
        <Card className="p-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Column Mappings & Transformations
            </h3>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="clearTarget" 
                  checked={clearTarget} 
                  onCheckedChange={(checked) => setClearTarget(checked === true)} 
                />
                <Label htmlFor="clearTarget" className="text-sm cursor-pointer flex items-center gap-1">
                  <Trash2 className="h-4 w-4 text-red-500" />
                  Clear target table before migration
                </Label>
              </div>
              <Button 
                onClick={addMapping} 
                variant="outline" 
                size="sm" 
                className="gap-1"
                disabled={!selectedSourceTable || !selectedTargetTable || !sourceSchema || !targetSchema}
              >
                <Plus className="h-4 w-4" />
                Add Mapping
              </Button>
            </div>
          </div>

          {columnMappings.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {!selectedSourceTable || !selectedTargetTable ? (
                <>
                  Please select both source and target tables first.
                  <br />
                  <span className="text-sm">Then click "Add Mapping" to create column mappings.</span>
                </>
              ) : (!sourceSchema || !targetSchema) ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading column schemas...
                </div>
              ) : (
                <div className="space-y-2">
                  <p>No column mappings defined.</p>
                  <p className="text-sm">Click "Add Mapping" to create one.</p>
                  <p className="text-sm text-amber-600 flex items-center justify-center gap-1 mt-4">
                    <AlertTriangle className="h-4 w-4" />
                    Note: Enable "Clear target table" to avoid duplicate key errors
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {columnMappings.map((mapping) => (
                <div
                  key={mapping.id}
                  className="flex items-center gap-4 p-4 bg-muted rounded-lg"
                >
                  {/* Source Column */}
                  <div className="flex-1">
                    <Label className="text-xs mb-1">Source Column</Label>
                    <Select
                      value={mapping.sourceColumn}
                      onValueChange={(value) => updateMapping(mapping.id, "sourceColumn", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sourceSchema?.columns.map((col) => (
                          <SelectItem key={col.name} value={col.name}>
                            {col.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Arrow */}
                  <ArrowRight className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-4" />

                  {/* Target Column */}
                  <div className="flex-1">
                    <Label className="text-xs mb-1">Target Column</Label>
                    <Select
                      value={mapping.targetColumn}
                      onValueChange={(value) => updateMapping(mapping.id, "targetColumn", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {targetSchema?.columns.map((col) => (
                          <SelectItem key={col.name} value={col.name}>
                            {col.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Transformation */}
                  <div className="flex-1">
                    <Label className="text-xs mb-1">Transformation</Label>
                    <Select
                      value={mapping.transform?.type || "none"}
                      onValueChange={(value) => {
                        if (value === "none") {
                          updateTransform(mapping.id, undefined);
                        } else {
                          if (value === "split") {
                            updateTransform(mapping.id, {
                              type: "split",
                              delimiter: " ",
                              partIndex: getDefaultSplitPartIndex(mapping.targetColumn || ""),
                            });
                          } else {
                            updateTransform(mapping.id, { type: value });
                          }
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="No transformation" />
                      </SelectTrigger>
                      <SelectContent>
                        {transformTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Transform Options */}
                  {mapping.transform?.type === "split" && (
                    <div className="flex gap-2 w-48">
                      <div>
                        <Label className="text-xs mb-1">Delimiter</Label>
                        <Input
                          placeholder=" "
                          value={mapping.transform.delimiter || ""}
                          onChange={(e) =>
                            updateTransform(mapping.id, {
                              ...mapping.transform,
                              delimiter: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-xs mb-1">Part</Label>
                        <Input
                          type="number"
                          placeholder="0"
                          value={mapping.transform.partIndex ?? ""}
                          onChange={(e) =>
                            updateTransform(mapping.id, {
                              ...mapping.transform,
                              partIndex: e.target.value === "" ? 0 : parseInt(e.target.value, 10) || 0,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {mapping.transform?.type === "constant" && (
                    <div className="w-32">
                      <Label className="text-xs mb-1">Value</Label>
                      <Input
                        placeholder="Constant value"
                        value={mapping.transform.value || ""}
                        onChange={(e) =>
                          updateTransform(mapping.id, {
                            ...mapping.transform,
                            value: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}

                  {mapping.transform?.type === "concat" && (
                    <div className="flex gap-2 w-80">
                      <div className="flex-1">
                        <Label className="text-xs mb-1">Source Columns</Label>
                        <Input
                          placeholder="col1,col2,..."
                          value={mapping.transform.columns?.join(',') || ''}
                          onChange={(e) =>
                            updateTransform(mapping.id, {
                              ...mapping.transform,
                              columns: e.target.value.split(',').map(c => c.trim()),
                            })
                          }
                        />
                      </div>
                      <div className="w-20">
                        <Label className="text-xs mb-1">Join</Label>
                        <Input
                          placeholder=" "
                          value={mapping.transform.delimiter || ''}
                          onChange={(e) =>
                            updateTransform(mapping.id, {
                              ...mapping.transform,
                              delimiter: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                
                  {mapping.transform?.type === "filter" && (
                    <div className="mt-2 flex gap-2">
                      
                      <select 
                        value={mapping.transform?.operator || "equals"}
                        onChange={(e) =>
                          updateMapping(
                            mapping.id,
                            "transform", {
                              ...mapping.transform,
                              operator: e.target.value,
                            }
                        )
                      }
                      className="border p-2 rounded"
                    >
                      <option value="equals">Equals</option>
                      <option value="greater_than">Greater Than</option>
                      <option value="less_than">Less Than</option>
                    </select>

                    <input
                      type="text"
                      placeholder="Enter value"
                      value={mapping.transform?.value || ""}
                      onChange={(e) =>
                        updateMapping(
                          mapping.id,
                          "transform",{
                            ...mapping.transform,
                            value: e.target.value,
                          }
                        )
                      }
                
                   className="border p-2 rounded"
                    />
                  </div>
                )}

                {mapping.transform?.type === "aggregate" && (
                  <div className="mt-2 flex gap-2">
                    
                    <select
                      value={mapping.transform?.aggregateType || "sum"}
                      onChange={(e) =>
                        updateMapping(
                          mapping.id,
                          "transform",
                          {
                            ...mapping.transform,
                            aggregateType: e.target.value,
                          }
                        )
                      }
                    >
                      <option value="sum">SUM</option>
                      <option value="avg">AVG</option>
                      <option value="count">COUNT</option>
                      <option value="min">MIN</option>
                      <option value="max">MAX</option>
                    </select>

                    <select
                      value={mapping.transform?.groupByColumn || ""}
                      onChange={(e) =>
                        updateMapping(
                          mapping.id,
                          "transform",
                          {
                            ...mapping.transform,
                            groupByColumn: e.target.value,
                          }
                        )
                      }
                    >
                      {sourceSchema?.columns.map((col) => (
                        <option key={col.name} value={col.name}>
                          {col.name}
                        </option>
                      ))}
                    </select>
                    
                  </div>
                )}
              

                  {/* Remove Button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500 hover:text-red-700 mt-4"
                    onClick={() => removeMapping(mapping.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 mb-8">
          <Button
            size="lg"
            disabled={!sourceConnection || !targetConnection || !selectedSourceTable || !selectedTargetTable || columnMappings.length === 0 || migrating}
            onClick={executeMigration}
            className="gap-2"
          >
            {migrating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Migrating...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Execute Migration
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate("/connections")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Connections
          </Button>
        </div>

        {/* Migration Result */}
        {migrationResult && (
          <Card className="p-6 mb-8 bg-green-50 border-green-200">
            <div className="flex items-center gap-2 mb-4">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <h3 className="text-lg font-semibold text-green-800">Migration Completed Successfully</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div>
                <Label>Source Table</Label>
                <p className="font-medium">{migrationResult.sourceTable}</p>
              </div>
              <div>
                <Label>Target Table</Label>
                <p className="font-medium">{migrationResult.targetTable}</p>
              </div>
              <div>
                <Label>Source Rows</Label>
                <p className="font-medium">{migrationResult.sourceRows}</p>
              </div>
              <div>
                <Label>Rows Migrated</Label>
                <p className="font-medium">{migrationResult.rowsMigrated}</p>
              </div>
            </div>
            
            {transformationPreview.length > 0 && (
              <div className="mt-4">
                <div className="flex items-center gap-2 mb-2">
                  <TableIcon className="h-4 w-4 text-green-600" />
                  <Label className="font-medium text-green-800">Transformation Preview</Label>
                </div>
                <DataTable
                  data={transformationPreview}
                  tableName={`Transformation Preview (${Math.min(transformationPreview.length, 10)} rows)`}
                  columns={transformationPreview.length > 0 ? Object.keys(transformationPreview[0]) : []}
                  maxRows={10}
                />
              </div>
            )}

            {targetSnapshot.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-2">
                  <TableIcon className="h-4 w-4 text-green-600" />
                  <Label className="font-medium text-green-800">Target Table Snapshot</Label>
                </div>
                <DataTable
                  data={targetSnapshot}
                  tableName={`${selectedTargetTable} (latest ${Math.min(targetSnapshot.length, 10)} rows)`}
                  columns={targetSnapshot.length > 0 ? Object.keys(targetSnapshot[0]) : []}
                  maxRows={10}
                />
              </div>
            )}
          </Card>
        )}

        <Card className="p-6 mb-8 border border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold text-foreground">Migration History</h3>
            </div>
            {historyLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Refreshing...</span>
              </div>
            )}
          </div>

          {historyLoading ? (
            <p className="text-sm text-muted-foreground">Loading history...</p>
          ) : migrationHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">No migrations recorded yet. Execute a migration to start the log.</p>
          ) : (
            <div className="space-y-3">
              {migrationHistory.map((entry) => (
                <div key={entry.id} className="p-4 border border-slate-200 rounded-lg bg-slate-50">
                  <div className="flex items-center justify-between text-sm">
                    <div className="font-medium text-slate-900">
                      {entry.sourceTable} → {entry.targetTable}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusBadgeStyles[entry.status]}`}>
                      {entry.status === "success" ? "Success" : entry.status === "error" ? "Failed" : "No data"}
                    </span>
                    <span className="text-xs text-slate-600">
                      Rows: {entry.rowsMigrated}/{entry.sourceRows} • Transforms: {entry.transformations}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{entry.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

      </div>
    </div>
  );
};

export default Migration;
