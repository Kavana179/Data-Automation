import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ArrowRight, Database, Loader2, Sparkles, CheckCircle, Play, RefreshCw, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { llmService, TransformResponse, ValidationResponse } from "@/lib/llmService";
import { databaseService } from "@/lib/database";
import { useDatabase } from "@/lib/DatabaseContext";
import CodePreview from "@/components/CodePreview";
import { BeforeAfterPreview } from "@/components/DataPreview";

const TransformAssistant = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { sourceConnection, targetConnection } = useDatabase();

  const [sourceTables, setSourceTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [schema, setSchema] = useState<{ tableName: string; columns: { name: string; type: string }[] } | null>(null);
  const [sampleData, setSampleData] = useState<Record<string, any>[]>([]);
  
  const [prompt, setPrompt] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [validation, setValidation] = useState<ValidationResponse | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, any>[] | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  // Load tables
  useEffect(() => {
    const loadTables = async () => {
      if (sourceConnection) {
        try {
          const tables = await databaseService.getTables(sourceConnection);
          setSourceTables(tables);
        } catch (error) {
          console.error("Error loading tables:", error);
        }
      }
    };
    loadTables();
  }, [sourceConnection]);

  // Load schema when table selected
  useEffect(() => {
    const loadSchema = async () => {
      if (selectedTable && sourceConnection) {
        try {
          const schemaResult = await databaseService.getTableSchema(sourceConnection, selectedTable);
          setSchema(schemaResult);
        } catch (error) {
          console.error("Error loading schema:", error);
        }
      }
    };
    loadSchema();
  }, [selectedTable, sourceConnection]);

  // Load sample data
  useEffect(() => {
    const loadSampleData = async () => {
      if (selectedTable && sourceConnection) {
        try {
          const dataResult = await databaseService.getTableData(sourceConnection, selectedTable, 5);
          if (dataResult.data) {
            setSampleData(dataResult.data);
          }
        } catch (error) {
          console.error("Error loading sample data:", error);
        }
      }
    };
    loadSampleData();
  }, [selectedTable, sourceConnection]);

  // Check for API key and set it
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

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "Error",
        description: "Please describe the transformation you want",
        variant: "destructive",
      });
      return;
    }

    if (!schema) {
      toast({
        title: "Error",
        description: "Please select a source table first",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setGeneratedCode("");
    setValidation(null);
    setTestResults(null);
    setTestError(null);

    try {
      const result: TransformResponse = await llmService.generateTransform({
        prompt,
        schema,
      });

      if (result.success) {
        setGeneratedCode(result.code);
        toast({
          title: "Code Generated",
          description: "Transformation code has been generated successfully",
        });
        
        // Auto-validate
        await validateCode(result.code);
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

  const handleTest = async () => {
    if (!generatedCode || sampleData.length === 0) return;

    setIsTesting(true);
    setTestResults(null);
    setTestError(null);

    try {
      const result = await llmService.testTransform(generatedCode, sampleData);
      
      if (result.success && result.results) {
        setTestResults(result.results);
        toast({
          title: "Test Complete",
          description: `Transformation applied to ${result.results.length} rows successfully`,
        });
      } else {
        setTestError(result.error || "Test failed");
        toast({
          title: "Test Failed",
          description: result.error || "Unknown error",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Test error:", error);
      setTestError(error instanceof Error ? error.message : "Unknown error");
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleRegenerate = () => {
    handleGenerate();
  };

  const handleEditCode = (newCode: string) => {
    setGeneratedCode(newCode);
    validateCode(newCode);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center gap-2">
            <Sparkles className="h-8 w-8 text-purple-500" />
            AI Transform Assistant
          </h1>
          <p className="text-muted-foreground">
            Describe your data transformation in plain English, and AI will generate the code for you.
          </p>
        </div>

        {/* Connection Warning */}
        {!sourceConnection && (
          <Card className="p-4 mb-6 bg-yellow-50 border-yellow-200">
            <div className="flex items-center gap-2 text-yellow-800">
              <Database className="h-4 w-4" />
              <span className="text-sm">
                Please connect to a source database first to use this feature.
              </span>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Input */}
          <div className="lg:col-span-1 space-y-6">
            {/* Table Selection */}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">1. Select Source Table</h3>
              <div className="space-y-4">
                <div>
                  <Label>Source Table</Label>
                  <Select value={selectedTable} onValueChange={setSelectedTable}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Choose a table" />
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

                {/* Schema Display */}
                {schema && (
                  <div>
                    <Label>Table Columns</Label>
                    <div className="mt-2 p-3 bg-muted rounded-md max-h-40 overflow-y-auto">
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

            {/* Prompt Input */}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">2. Describe Transformation</h3>
              <div className="space-y-4">
                <div>
                  <Label>What do you want to do?</Label>
                  <Textarea
                    placeholder="Example: Split the full_name column into first_name and last_name, convert email to lowercase, and create an age_group column based on age"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="mt-2 min-h-32"
                  />
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={!selectedTable || !prompt.trim() || isGenerating}
                  className="w-full"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate Transform
                    </>
                  )}
                </Button>
              </div>

              {/* Example Prompts */}
              <div className="mt-4 p-3 bg-muted/50 rounded-md">
                <Label className="text-xs mb-2 block">Example prompts:</Label>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• "Convert all text to uppercase"</li>
                  <li>• "Split full_name into first and last"</li>
                  <li>• "Create age_group from age (minor, adult, senior)"</li>
                  <li>• "Calculate total = price * quantity"</li>
                </ul>
              </div>
            </Card>
          </div>

          {/* Right Column: Output */}
          <div className="lg:col-span-2 space-y-6">
            {/* Validation Status */}
            {validation && (
              <Card className={`p-4 ${validation.valid ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                <div className="flex items-center gap-2">
                  {validation.valid ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`font-medium ${validation.valid ? "text-green-800" : "text-red-800"}`}>
                    {validation.valid ? "Code is valid" : "Code has issues"}
                  </span>
                </div>
                {validation.errors && validation.errors.length > 0 && (
                  <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                    {validation.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {/* Code Preview */}
            {generatedCode && (
              <CodePreview
                code={generatedCode}
                description="Generated transformation"
                onEdit={handleEditCode}
                onRegenerate={handleRegenerate}
                columnsUsed={validation?.columnsUsed || []}
                columnsCreated={validation?.columnsCreated || []}
                isGenerating={isGenerating}
              />
            )}

            {/* Test Results */}
            {(testResults || testError) && (
              <BeforeAfterPreview
                beforeData={sampleData}
                afterData={testResults || sampleData}
                schemaColumns={schema?.columns || []}
                newColumns={validation?.columnsCreated || []}
              />
            )}

            {/* Test Error */}
            {testError && (
              <Card className="p-4 bg-red-50 border-red-200">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertTriangle className="h-5 w-5" />
                  <span className="font-medium">Test Failed</span>
                </div>
                <p className="mt-2 text-sm text-red-700">{testError}</p>
              </Card>
            )}

            {/* Actions */}
            {generatedCode && validation?.valid && (
              <div className="flex justify-end gap-4">
                <Button
                  variant="outline"
                  onClick={handleTest}
                  disabled={isTesting || sampleData.length === 0}
                >
                  {isTesting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Test on Sample Data
                    </>
                  )}
                </Button>

                <Button
                  onClick={() => {
                    toast({
                      title: "Added to Pipeline",
                      description: "Transformation added to pipeline builder",
                    });
                    navigate("/pipeline-builder");
                  }}
                >
                  <ArrowRight className="h-4 w-4 mr-2" />
                  Add to Pipeline
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TransformAssistant;
