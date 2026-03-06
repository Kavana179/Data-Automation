import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { Database, Target, TestTube } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useDatabase, TestCase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";

const Development = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const {
    projects,
    addTestCase,
    sourceConnection,
    targetConnection,
    lastMigrationSummary,
    testReports
  } = useDatabase();

  const urlProjectId = searchParams.get("projectId");
  const urlModuleId = searchParams.get("moduleId");

  if (projects.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-semibold mb-4">Access Denied</h2>
          <p className="text-muted-foreground mb-6">
            Please complete the Planning phase first by creating a project and module.
          </p>
          <Button onClick={() => navigate("/planning")}>Go to Planning</Button>
        </Card>
      </div>
    );
  }

  const currentProject = urlProjectId ? projects.find((project) => project.id === urlProjectId) : null;
  const currentModule =
    currentProject && urlModuleId
      ? currentProject.modules.find((module) => module.id === urlModuleId)
      : null;

  if (!currentProject || !currentModule) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-semibold mb-4">Select Project and Module</h2>
          <p className="text-muted-foreground mb-6">
            Please select a project and module to work with before creating test cases.
          </p>
          <Button onClick={() => navigate("/projects")}>Go to Projects</Button>
        </Card>
      </div>
    );
  }

  const [formValues, setFormValues] = useState({ name: "", description: "" });
  const [recentTestCase, setRecentTestCase] = useState<TestCase | null>(null);
  const [saving, setSaving] = useState(false);

  const moduleTestCases = currentModule.testCases || [];
  const displayTestCases = moduleTestCases.slice(-3).reverse();
  const activeTestCase =
    recentTestCase ?? (moduleTestCases.length ? moduleTestCases[moduleTestCases.length - 1] : null);
  const hasConnections = Boolean(sourceConnection && targetConnection);
  const passedReports = testReports.filter((report) => report.status === "PASS").length;

  const handleCreateTestCase = () => {
    const trimmedName = formValues.name.trim();
    if (!trimmedName) {
      toast({
        title: "Name required",
        description: "Enter a name so the test case can be tracked.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const createdTestCase = addTestCase(currentProject.id, currentModule.id, {
        name: trimmedName,
        description: formValues.description.trim(),
      });

      if (createdTestCase) {
        setRecentTestCase(createdTestCase);
        setFormValues({ name: "", description: "" });
        toast({
          title: "Test case ready",
          description: `Created ${createdTestCase.testCaseId} for ${currentModule.name}`,
        });
      } else {
        toast({
          title: "Creation failed",
          description: "Unable to add the test case. Try again in a moment.",
          variant: "destructive",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGoToMigration = () => {
    if (!activeTestCase) return;
    navigate(`/migration?testCaseId=${activeTestCase.id}`);
  };

  const handleGoToTestLab = () => {
    if (!activeTestCase) return;
    navigate(`/test-lab-operations?testCaseId=${activeTestCase.id}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Automation Development</p>
          <h1 className="text-3xl font-bold text-foreground">Ship ETL-ready test cases</h1>
          <p className="text-sm text-muted-foreground">
            Follow the steps below to create a test case, link a migration, validate in the test lab, and keep
            the reporting in sync.
          </p>
        </div>

        <div className="grid gap-6">
          <Card className="space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.4em] text-muted-foreground">
              <Database className="h-4 w-4 text-muted-foreground" />
              <span>Step 1 · create a test case</span>
            </div>
            <h2 className="text-xl font-semibold text-foreground">Only name and description needed</h2>
            <p className="text-sm text-muted-foreground">
              Every automation begins with a concise test case. Capture the intent now, so the migration and validation
              steps can tie back to it.
            </p>
            <div className="space-y-3">
              <Input
                placeholder="Test case name"
                value={formValues.name}
                onChange={(event) => setFormValues((prev) => ({ ...prev, name: event.target.value }))}
              />
              <Textarea
                placeholder="Add a short description"
                value={formValues.description}
                onChange={(event) => setFormValues((prev) => ({ ...prev, description: event.target.value }))}
                rows={3}
                className="resize-none"
              />
            </div>
            <Button onClick={handleCreateTestCase} disabled={saving || !formValues.name.trim()} className="w-full">
              {saving ? "Saving test case…" : "Save test case"}
            </Button>

            {displayTestCases.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
                  Recent test cases
                </p>
                <div className="grid gap-2 md:grid-cols-2">
                  {displayTestCases.map((testCase) => (
                    <div key={testCase.id} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                      <p className="text-sm font-semibold text-foreground">{testCase.name}</p>
                      <p className="text-xs text-muted-foreground">{testCase.description || "No description yet"}</p>
                      <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">{testCase.testCaseId}</p>
                      {testCase.lastMigrationTimestamp && (
                        <p className="text-[11px] text-slate-400">
                          Last ETL {new Date(testCase.lastMigrationTimestamp).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.4em] text-muted-foreground">
              <Target className="h-4 w-4 text-muted-foreground" />
              <span>Step 2 · run migration</span>
            </div>
            <h2 className="text-xl font-semibold text-foreground">
              {activeTestCase ? `${activeTestCase.name} • ${activeTestCase.testCaseId}` : "Link a migration next"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Open the migration canvas, tie it to this test case, and once the job runs you can validate the ETL
              snapshot in the next step.
            </p>
            <Button
              variant="outline"
              onClick={handleGoToMigration}
              disabled={!activeTestCase || !hasConnections}
              className="w-full"
            >
              {hasConnections ? "Open migration" : "Connect databases first"}
            </Button>
            {lastMigrationSummary ? (
              <div className="rounded-lg border border-dashed border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">
                <p className="text-sm font-semibold text-blue-900">Latest ETL snapshot</p>
                <p>
                  {lastMigrationSummary.sourceTable} → {lastMigrationSummary.targetTable}
                </p>
                <p>Rows migrated: {lastMigrationSummary.rowsMigrated}</p>
                <p>Executed {new Date(lastMigrationSummary.timestamp).toLocaleString()}</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No migrations recorded yet. Run Step 2 once you have configured the mapping.
              </p>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.4em] text-muted-foreground">
              <TestTube className="h-4 w-4 text-muted-foreground" />
              <span>Step 3 · test lab & reporting</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Validate the migration output by running the stored queries and keep an eye on the result report table.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleGoToTestLab} disabled={!activeTestCase}>
                Open Test Lab
              </Button>
              <Button variant="ghost" onClick={() => navigate("/result")}>
                View reports ({testReports.length})
              </Button>
            </div>
            {testReports.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {passedReports} passed / {testReports.length - passedReports} failed so far.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Reports will appear here after you run the validation.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Development;
