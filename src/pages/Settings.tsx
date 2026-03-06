import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { llmService } from "@/lib/llmService";
import { Key, CheckCircle, AlertCircle, Loader2 } from "lucide-react";

const Settings = () => {
  const { toast } = useToast();
  const [geminiKey, setGeminiKey] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [keyStatus, setKeyStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [autoCommit, setAutoCommit] = useState(false);
  const [backupBeforeMigration, setBackupBeforeMigration] = useState(true);

  // Load saved settings on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("gemini_api_key");
    if (savedKey) {
      setGeminiKey(savedKey);
      llmService.setApiKey(savedKey);
      setKeyStatus(savedKey ? "valid" : "idle");
    }
  }, []);

  // Save Gemini key
  const handleSaveGeminiKey = async () => {
    if (!geminiKey.trim()) {
      toast({
        title: "Error",
        description: "Please enter an API key",
        variant: "destructive",
      });
      return;
    }

    setIsValidating(true);
    setKeyStatus("idle");

    try {
      // Validate key by testing a simple transform generation
      llmService.setApiKey(geminiKey);
      
      const result = await llmService.generateTransform({
        prompt: "convert email to uppercase",
        schema: {
          tableName: "test",
          columns: [{ name: "email", type: "varchar" }],
        },
      });

      if (result.success) {
        localStorage.setItem("gemini_api_key", geminiKey);
        setKeyStatus("valid");
        toast({
          title: "API Key Saved",
          description: "Gemini API key is valid and saved",
        });
      } else {
        setKeyStatus("invalid");
        toast({
          title: "Invalid API Key",
          description: result.error || "The API key could not be validated",
          variant: "destructive",
        });
      }
    } catch (error) {
      setKeyStatus("invalid");
      toast({
        title: "Validation Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsValidating(false);
    }
  };

  // Save general settings
  const handleSaveSettings = () => {
    localStorage.setItem("auto_commit", String(autoCommit));
    localStorage.setItem("backup_before_migration", String(backupBeforeMigration));
    
    toast({
      title: "Settings Saved",
      description: "Your preferences have been saved",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Settings</h1>
          <p className="text-muted-foreground">
            Configure your migration preferences, API keys, and defaults.
          </p>
        </div>

        <div className="space-y-6">
          {/* LLM API Settings */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Key className="h-5 w-5" />
              AI/LLM Settings
            </h2>
            <div className="space-y-4">
              <div>
                <Label htmlFor="gemini-key">Google Gemini API Key</Label>
                <p className="text-sm text-muted-foreground mb-3">
                  Get your free API key from{" "}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Google AI Studio
                  </a>
                </p>
                <Input
                  id="gemini-key"
                  type="password"
                  placeholder="Enter your Gemini API key"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="mt-2"
                />
              </div>

              {/* Key Status */}
              {geminiKey && (
                <div className="flex items-center gap-2">
                  {isValidating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm text-muted-foreground">Validating...</span>
                    </>
                  ) : keyStatus === "valid" ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <Badge variant="secondary" className="bg-green-100 text-green-800">
                        Valid
                      </Badge>
                    </>
                  ) : keyStatus === "invalid" ? (
                    <>
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      <Badge variant="destructive">Invalid</Badge>
                    </>
                  ) : null}
                </div>
              )}

              <Button
                onClick={handleSaveGeminiKey}
                disabled={!geminiKey.trim() || isValidating}
                className="w-full sm:w-auto"
              >
                {isValidating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Validating...
                  </>
                ) : (
                  "Save & Validate API Key"
                )}
              </Button>

              <div className="p-3 bg-muted rounded-md">
                <h4 className="text-sm font-medium mb-2">Available Models (Free Tier)</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• <strong>Gemini 1.5 Flash:</strong> Best for data transformations (15 req/min)</li>
                  <li>• <strong>Gemini 1.5 Pro:</strong> More capable, higher quality</li>
                </ul>
              </div>
            </div>
          </Card>

          {/* Migration Settings */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Migration Settings</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Auto-commit changes</Label>
                  <p className="text-sm text-muted-foreground">
                    Automatically commit changes after migration
                  </p>
                </div>
                <Switch
                  checked={autoCommit}
                  onCheckedChange={setAutoCommit}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Backup before migration</Label>
                  <p className="text-sm text-muted-foreground">
                    Create backup of target database before migration
                  </p>
                </div>
                <Switch
                  checked={backupBeforeMigration}
                  onCheckedChange={setBackupBeforeMigration}
                />
              </div>
            </div>
          </Card>

          {/* Default Connection */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Default Connection</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="default-host">Default Host</Label>
                <Input id="default-host" placeholder="localhost" className="mt-2" />
              </div>
              <div>
                <Label htmlFor="default-port">Default Port</Label>
                <Input id="default-port" placeholder="5432" className="mt-2" />
              </div>
            </div>
          </Card>

          <div className="flex justify-end">
            <Button onClick={handleSaveSettings}>Save Settings</Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
