import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ArrowLeft, ArrowRight, Database, Loader2, Sparkles, CheckCircle, Play, AlertTriangle, ListChecks } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  llmService,
  TransformResponse,
  ValidationResponse,
  TransformPlan,
  RunTransformPipelineResponse
} from "@/lib/llmService";
import { databaseService } from "@/lib/database";
import { useDatabase } from "@/lib/DatabaseContext";
import CodePreview from "@/components/CodePreview";
import { BeforeAfterPreview } from "@/components/DataPreview";
import { ProgressSteps } from "@/components/ProgressSteps";
 
const TransformAssistant = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { sourceConnection } = useDatabase();
 
  const [sourceTables, setSourceTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [schema, setSchema] = useState<{ tableName: string; columns: { name: string; type: string }[] } | null>(null);
  const [sampleData, setSampleData] = useState<Record<string, any>[]>([]);
  const [validationDataMode, setValidationDataMode] = useState<"table" | "custom">("table");
  const [customDataText, setCustomDataText] = useState<string>("[]");
 
  const [prompt, setPrompt] = useState("");
  const [plan, setPlan] = useState<TransformPlan | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
 
  const [generatedCode, setGeneratedCode] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [validation, setValidation] = useState<ValidationResponse | null>(null);
 
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const [pipelineResult, setPipelineResult] = useState<RunTransformPipelineResponse | null>(null);
  const [testResults, setTestResults] = useState<Record<string, any>[] | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
 
  const [activeStep, setActiveStep] = useState(1);
 
  const getValidationInputData = (): Record<string, any>[] => {
    if (validationDataMode === "table") return sampleData;
    try {
      const parsed = JSON.parse(customDataText);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item) => item && typeof item === "object");
    } catch {
      return [];
    }
  };
 
  const getCustomDataParseError = (): string | null => {
    if (validationDataMode !== "custom") return null;
    try {
      const parsed = JSON.parse(customDataText);
      if (!Array.isArray(parsed)) return "Custom data must be a JSON array of rows.";
      const invalidRow = parsed.find((item) => !item || typeof item !== "object" || Array.isArray(item));
      if (invalidRow !== undefined) return "Each row must be a JSON object (key/value pairs).";
      return null;
    } catch {
      return "Custom JSON is invalid.";
    }
  };
  const customDataParseError = getCustomDataParseError();
  const validationInputData = customDataParseError ? [] : getValidationInputData();
 
  const steps = [
    { id: 1, title: "Choose Data", description: "Select source table" },
    { id: 2, title: "Plan", description: "Describe ETL goal" },
    { id: 3, title: "Generate", description: "Create Python code" },
    { id: 4, title: "Validate", description: "Run gate checks" },
    { id: 5, title: "Approve", description: "Ready for migration" },
  ];
 
  const completedSteps = [
    ...(selectedTable ? [1] : []),
    ...(plan ? [2] : []),
    ...(generatedCode && validation?.valid ? [3] : []),
    ...(pipelineResult?.status === "pass" ? [4] : []),
    ...(pipelineResult?.status === "pass" ? [5] : []),
  ];
 
  useEffect(() => {
    const loadTables = async () => {
      if (!sourceConnection) return;
      try {
        const tables = await databaseService.getTables(sourceConnection);
        setSourceTables(tables);
      } catch (error) {
        console.error("Error loading tables:", error);
      }
    };
    loadTables();
  }, [sourceConnection]);
 
  useEffect(() => {
    const loadSchema = async () => {
      if (!selectedTable || !sourceConnection) return;
      try {
        const schemaResult = await databaseService.getTableSchema(sourceConnection, selectedTable);
        setSchema(schemaResult);
      } catch (error) {
        console.error("Error loading schema:", error);
      }
    };
    loadSchema();
  }, [selectedTable, sourceConnection]);
 
  useEffect(() => {
    const loadSampleData = async () => {
      if (!selectedTable || !sourceConnection) return;
      try {
        const dataResult = await databaseService.getTableData(sourceConnection, selectedTable, 10);
        const rows = dataResult.data || [];
        setSampleData(rows);
        setCustomDataText(JSON.stringify(rows, null, 2));
      } catch (error) {
        console.error("Error loading sample data:", error);
      }
    };
    loadSampleData();
  }, [selectedTable, sourceConnection]);
 
  useEffect(() => {
    const apiKey = localStorage.getItem("gemini_api_key");
    if (apiKey) {
      llmService.setApiKey(apiKey);
    } else {
      toast({
        title: "API Key Required",
        description: "Please add your Gemini API key in Settings first",
        variant: "destructive",
      });
      navigate("/settings");
    }
  }, [navigate, toast]);
 
  const resetFromPlan = () => {
    setPlan(null);
    setGeneratedCode("");
    setValidation(null);
    setPipelineResult(null);
    setTestResults(null);
    setTestError(null);
    setValidationDataMode("table");
  };
 
  const validateCode = async (code: string) => {
    if (!schema) return;
    try {
      const result = await llmService.validateCode({
        code,
        schema: { columns: schema.columns },
      });
      setValidation(result);
    } catch (error) {
      console.error("Validation error:", error);
    }
  };
 
  const handlePlan = async () => {
    if (!prompt.trim() || !schema) return;
 
    setIsPlanning(true);
    resetFromPlan();
 
    try {
      const result = await llmService.planTransform({
        prompt,
        sourceSchema: schema,
        sampleData,
      });
 
      if (result.success && result.plan) {
        setPlan(result.plan);
        setActiveStep(3);
        toast({
          title: "Plan Generated",
          description: `Created ${result.plan.operations.length} transformation steps`,
        });
      } else {
        toast({
          title: "Plan Failed",
          description: result.error || "Failed to generate transformation plan",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Plan error:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsPlanning(false);
    }
  };
 
  const handleGenerate = async () => {
    if (!prompt.trim() || !schema || !plan) return;
 
    setIsGenerating(true);
    setGeneratedCode("");
    setValidation(null);
    setPipelineResult(null);
    setTestResults(null);
    setTestError(null);
 
    try {
      const result: TransformResponse = await llmService.generateTransform({
        prompt,
        schema,
        plan,
      });
 
      if (result.success) {
        setGeneratedCode(result.code);
        await validateCode(result.code);
        toast({
          title: "Code Generated",
          description: "Transformation code has been generated successfully",
        });
      } else {
        toast({
          title: "Generation Failed",
          description: result.error || "Failed to generate transformation code",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };
 
  const handleRunPipeline = async () => {
    if (!generatedCode || validationInputData.length === 0 || !schema) {
      toast({
        title: "No validation data",
        description: "Provide sample rows (table sample or valid custom JSON array) before running validation.",
        variant: "destructive",
      });
      return;
    }
 
    setIsRunningPipeline(true);
    setPipelineResult(null);
    setTestResults(null);
    setTestError(null);
 
    try {
      const result = await llmService.runTransformPipeline({
        code: generatedCode,
        sampleData: validationInputData,
        schema,
        qualityChecks: plan?.qualityChecks || [],
        prompt,
        plan: plan || undefined,
      });
 
      setPipelineResult(result);
      if (result.success && result.results) {
        setTestResults(result.results);
      } else if (result.success && result.preview) {
        setTestResults(result.preview);
      }
 
      if (result.success && result.status === "pass") {
        toast({
          title: "Validation Passed",
          description: `All quality checks passed on ${validationInputData.length} input rows.`,
        });
      } else if (result.success && result.status === "fail") {
        toast({
          title: "Validation Failed",
          description: `Checks failed on ${validationInputData.length} input rows.`,
          variant: "destructive",
        });
      } else {
        setTestError(result.error || "Pipeline execution failed");
        toast({
          title: "Execution Error",
          description: result.error || "Pipeline execution failed",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Pipeline error:", error);
      setTestError(error instanceof Error ? error.message : "Unknown error");
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsRunningPipeline(false);
    }
  };
 
  const handleEditCode = (newCode: string) => {
    setGeneratedCode(newCode);
    setPipelineResult(null);
    setTestResults(null);
    setTestError(null);
    validateCode(newCode);
  };
 
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-cyan-50/40">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Card className="relative overflow-hidden border-slate-200 mb-6">
          <div className="absolute -top-16 -right-10 h-44 w-44 rounded-full bg-cyan-200/60 blur-2xl" />
          <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-amber-200/70 blur-2xl" />
          <div className="relative p-6 bg-gradient-to-br from-white via-slate-50 to-cyan-50">
            <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center gap-2">
              <Sparkles className="h-8 w-8 text-cyan-700" />
              AI Transform Assistant
            </h1>
            <p className="text-slate-700">
              Guided mode: complete one step at a time. No clutter.
            </p>
            <div className="mt-3">
              <Badge variant="outline">Step {activeStep} of 5</Badge>
            </div>
          </div>
        </Card>
 
        <Card className="p-5 mb-6">
          <ProgressSteps steps={steps} currentStep={activeStep} completedSteps={completedSteps} />
        </Card>
 
        {!sourceConnection && (
          <Card className="p-4 mb-6 bg-yellow-50 border-yellow-200">
            <div className="flex items-center gap-2 text-yellow-800">
              <Database className="h-4 w-4" />
              <span className="text-sm">
                Connect to a source database first.
              </span>
            </div>
          </Card>
        )}
 
        {activeStep === 1 && (
          <Card className="p-6">
            <h3 className="font-semibold mb-4">Step 1: Choose Source Table</h3>
            <div className="max-w-xl space-y-4">
              <div>
                <Label>Source Table</Label>
                <Select
                  value={selectedTable}
                  onValueChange={(value) => {
                    setSelectedTable(value);
                    resetFromPlan();
                  }}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Choose a table" />
                  </SelectTrigger>
                  <SelectContent>
                    {sourceTables.map((table) => (
                      <SelectItem key={table} value={table}>{table}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {schema && (
                <div>
                  <Label>Detected Columns</Label>
                  <div className="mt-2 p-3 bg-slate-50 rounded-md max-h-48 overflow-y-auto border">
                    <div className="grid grid-cols-2 gap-2">
                      {schema.columns.map((col) => (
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
        )}
 
        {activeStep === 2 && (
          <Card className="p-6">
            <h3 className="font-semibold mb-4">Step 2: Describe ETL Rule and Generate Plan</h3>
            <div className="space-y-4 max-w-3xl">
              {schema && (
                <div className="rounded-md border bg-slate-50 p-4">
                  <p className="text-sm font-medium text-slate-900">Selected Table: {schema.tableName}</p>
                  <p className="text-xs text-slate-600 mt-1 mb-2">Available columns for prompt writing</p>
                  <div className="flex flex-wrap gap-2">
                    {schema.columns.map((col) => (
                      <Badge key={col.name} variant="outline">
                        {col.name} ({col.type})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <Label>What should be transformed?</Label>
                <Textarea
                  placeholder="Example: Split full_name into first_name and last_name, normalize email lowercase, cast amount to float, and ensure customer_id is not null."
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    resetFromPlan();
                  }}
                  className="mt-2 min-h-36"
                />
              </div>
              <Button onClick={handlePlan} disabled={!selectedTable || !prompt.trim() || isPlanning}>
                {isPlanning ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Planning...
                  </>
                ) : (
                  <>
                    <ListChecks className="h-4 w-4 mr-2" />
                    Generate Plan
                  </>
                )}
              </Button>
              {plan && (
                <div className="rounded-md border border-cyan-200 bg-cyan-50 p-4">
                  <p className="font-medium text-cyan-900">Plan ready</p>
                  <p className="text-sm text-cyan-800">Operations: {plan.operations.length} | Checks: {plan.qualityChecks.length}</p>
                </div>
              )}
            </div>
          </Card>
        )}
 
        {activeStep === 3 && (
          <Card className="p-6">
            <h3 className="font-semibold mb-4">Step 3: Generate Code From Plan</h3>
            <div className="space-y-5">
              {schema && (
                <div className="rounded-md border bg-slate-50 p-4">
                  <p className="text-sm font-medium text-slate-900">Selected Table: {schema.tableName}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {schema.columns.map((col) => (
                      <Badge key={col.name} variant="outline">
                        {col.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {plan && (
                <div className="rounded-md border bg-slate-50 p-4">
                  <Label className="text-xs">Plan Operations</Label>
                  <div className="mt-2 space-y-2">
                    {plan.operations.slice(0, 6).map((op, idx) => (
                      <div key={op.id || idx} className="text-xs rounded-md border bg-white p-2">
                        <div className="font-medium">{op.type || "operation"}</div>
                        <div className="text-muted-foreground">{op.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <Button onClick={handleGenerate} disabled={!plan || isGenerating}>
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Code
                  </>
                )}
              </Button>
              {generatedCode && (
                <CodePreview
                  code={generatedCode}
                  description="Generated transformation"
                  onEdit={handleEditCode}
                  onRegenerate={handleGenerate}
                  columnsUsed={validation?.columnsUsed || []}
                  columnsCreated={validation?.columnsCreated || []}
                  isGenerating={isGenerating}
                />
              )}
              {validation && (
                <Card className={`p-4 ${validation.valid ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                  <div className="flex items-center gap-2">
                    {validation.valid ? <CheckCircle className="h-5 w-5 text-green-600" /> : <AlertCircle className="h-5 w-5 text-red-600" />}
                    <span className={`font-medium ${validation.valid ? "text-green-800" : "text-red-800"}`}>
                      {validation.valid ? "Code is valid" : "Code has issues"}
                    </span>
                  </div>
                  {validation.errors && validation.errors.length > 0 && (
                    <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                      {validation.errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                  )}
                </Card>
              )}
            </div>
          </Card>
        )}
 
        {activeStep === 4 && (
          <div className="space-y-6">
            {schema && (
              <Card className="p-4 bg-slate-50 border-slate-200">
                <p className="text-sm font-medium text-slate-900">Selected Table: {schema.tableName}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {schema.columns.map((col) => (
                    <Badge key={col.name} variant="outline">
                      {col.name}
                    </Badge>
                  ))}
                </div>
              </Card>
            )}
            {validation && (
              <Card className={`p-4 ${validation.valid ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                <div className="flex items-center gap-2">
                  {validation.valid ? <CheckCircle className="h-5 w-5 text-green-600" /> : <AlertCircle className="h-5 w-5 text-red-600" />}
                  <span className={`font-medium ${validation.valid ? "text-green-800" : "text-red-800"}`}>
                    {validation.valid ? "Code is valid" : "Code has issues"}
                  </span>
                </div>
                {validation.errors && validation.errors.length > 0 && (
                  <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                    {validation.errors.map((err, i) => <li key={i}>{err}</li>)}
                  </ul>
                )}
              </Card>
            )}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">Step 4: Test and Quality Gate</h3>
              <div className="space-y-4 mb-4">
                <div>
                  <Label>Validation Data Source</Label>
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      variant={validationDataMode === "table" ? "default" : "outline"}
                      onClick={() => setValidationDataMode("table")}
                    >
                      Use Table Sample
                    </Button>
                    <Button
                      type="button"
                      variant={validationDataMode === "custom" ? "default" : "outline"}
                      onClick={() => setValidationDataMode("custom")}
                    >
                      Use Custom JSON
                    </Button>
                  </div>
                </div>
                {validationDataMode === "custom" && (
                  <div>
                    <Label>Custom Sample Rows (JSON array)</Label>
                    <Textarea
                      value={customDataText}
                      onChange={(e) => setCustomDataText(e.target.value)}
                      className="mt-2 min-h-44 font-mono text-xs"
                      placeholder='[{"id":1,"name":"Alice"},{"id":2,"name":"Bob"}]'
                    />
                    {customDataParseError && (
                      <p className="mt-2 text-sm text-red-700">{customDataParseError}</p>
                    )}
                  </div>
                )}
                <div className="rounded-md border bg-slate-50 p-3 text-sm">
                  Running validation on <span className="font-semibold">{validationInputData.length}</span> rows.
                </div>
              </div>
              <Button variant="outline" onClick={handleRunPipeline} disabled={isRunningPipeline || validationInputData.length === 0 || !generatedCode || !!customDataParseError}>
                {isRunningPipeline ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Running Gate...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Test + Validate
                  </>
                )}
              </Button>
              {pipelineResult && (
                <div className={`mt-4 p-4 rounded-md border ${pipelineResult.status === "pass" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                  <div className="flex items-center gap-2">
                    {pipelineResult.status === "pass" ? <CheckCircle className="h-5 w-5 text-green-600" /> : <AlertTriangle className="h-5 w-5 text-red-600" />}
                    <span className={pipelineResult.status === "pass" ? "text-green-800 font-medium" : "text-red-800 font-medium"}>
                      Gate Status: {pipelineResult.status?.toUpperCase()}
                    </span>
                  </div>
                  {pipelineResult.failedRules && pipelineResult.failedRules.length > 0 && (
                    <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                      {pipelineResult.failedRules.map((item) => (
                        <li key={item.id}>{item.type}{item.column ? `:${item.column}` : ""} - {item.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Card>
            {(testResults || testError) && (
              <BeforeAfterPreview
                beforeData={validationInputData}
                afterData={testResults || validationInputData}
                schemaColumns={schema?.columns || []}
                newColumns={validation?.columnsCreated || []}
              />
            )}
            {testError && (
              <Card className="p-4 bg-red-50 border-red-200">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertTriangle className="h-5 w-5" />
                  <span className="font-medium">Execution Error</span>
                </div>
                <p className="mt-2 text-sm text-red-700">{testError}</p>
              </Card>
            )}
          </div>
        )}
 
        {activeStep === 5 && (
          <Card className="p-6 bg-green-50 border-green-200">
            <h3 className="font-semibold mb-2 text-green-900">Step 5: Approve for Migration</h3>
            <p className="text-green-800 mb-4">
              Quality gate passed. This transformation is ready to use in migration.
            </p>
            <Button
              onClick={() => {
                toast({
                  title: "Approved",
                  description: "Transformation approved for migration flow",
                });
                navigate("/migration");
              }}
            >
              <ArrowRight className="h-4 w-4 mr-2" />
              Go to Migration
            </Button>
          </Card>
        )}
 
        <div className="mt-6 flex items-center justify-between">
          <Button variant="outline" onClick={() => setActiveStep((s) => Math.max(1, s - 1))} disabled={activeStep === 1}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Button
            onClick={() => setActiveStep((s) => Math.min(5, s + 1))}
            disabled={
              (activeStep === 1 && !selectedTable) ||
              (activeStep === 2 && !plan) ||
              (activeStep === 3 && !(generatedCode && validation?.valid)) ||
              (activeStep === 4 && pipelineResult?.status !== "pass") ||
              activeStep === 5
            }
          >
            Next
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
};
 
export default TransformAssistant;