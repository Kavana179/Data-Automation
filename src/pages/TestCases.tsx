import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TestTube, Target } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";
import {
  normalizeTestCase,
  TestCaseSummary,
  type TestCasePriority,
} from "@/components/TestCaseSummary";

const TestCases = () => {
  const navigate = useNavigate();
  const { projectId, moduleId } = useParams();
  const { projects, addTestCase, updateTestCase, deleteTestCase } = useDatabase();
  const { toast } = useToast();

  const project = projects.find((p) => p.id === projectId);
  const module = project?.modules.find((m) => m.id === moduleId);

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTestCase, setEditingTestCase] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    priority: "Medium" as TestCasePriority,
  });

  if (!project || !module) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
        <Card className="max-w-md border border-dashed border-muted-foreground/60 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Project or module not found. Navigate back to the projects list to continue.
          </p>
          <Button className="mt-4" onClick={() => navigate("/projects")}>
            Go to Projects
          </Button>
        </Card>
      </div>
    );
  }

  const testCases = module.testCases.map((tc) => normalizeTestCase(tc as Record<string, unknown>, project.id, module.id));

  const handleCreateTestCase = () => {
    if (formData.name.trim()) {
      addTestCase(project.id, module.id, {
        name: formData.name.trim(),
        description: formData.description.trim(),
        priority: formData.priority,
      });
      toast({
        title: "Created",
        description: "Test case created successfully",
      });
      setFormData({ name: "", description: "", priority: "Medium" });
      setShowCreateDialog(false);
    }
  };

  const handleEditTestCase = (testCase: any) => {
    setEditingTestCase(testCase);
    setFormData({ name: testCase.name, description: testCase.description, priority: testCase.priority });
  };

  const handleUpdateTestCase = () => {
    if (editingTestCase && formData.name.trim()) {
      updateTestCase(project.id, module.id, editingTestCase.id, {
        name: formData.name,
        description: formData.description,
        priority: formData.priority,
      });
      toast({
        title: "Updated",
        description: "Test case updated successfully",
      });
      setEditingTestCase(null);
      setFormData({ name: "", description: "", priority: "Medium" });
    }
  };

  const handleDeleteTestCase = (testCaseId: string) => {
    deleteTestCase(project.id, module.id, testCaseId);
    toast({
      title: "Deleted",
      description: "Test case deleted successfully",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <button
              className="hover:text-blue-600 hover:underline"
              onClick={() => navigate("/planning")}
            >
              Automation Planning
            </button>
            <span>/</span>
            <button
              className="hover:text-blue-600 hover:underline"
              onClick={() => navigate("/projects")}
            >
              Projects
            </button>
            <span>/</span>
            <span className="font-medium text-gray-900">{module.name}</span>
          </div>
          <Button
            className="justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-blue-500 text-white hover:bg-blue-600"
            onClick={() => navigate("/")}
          >
            <Target className="w-4 h-4" />
            Home
          </Button>
        </div>

        <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 flex items-center space-x-3">
                <TestTube className="w-8 h-8 text-blue-500" />
                <span>Test Case Management</span>
              </h2>
              <p className="text-gray-600 mt-1">Project: <span className="font-medium text-blue-600">{project.name}</span> · Module: <span className="font-medium text-blue-600">{module.name}</span></p>
            </div>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus w-4 h-4 mr-2">
                    <path d="M5 12h14"></path>
                    <path d="M12 5v14"></path>
                  </svg>
                  Create Test Case
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Test Case</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Test Case Name</label>
                    <Input
                      placeholder="Enter test case name..."
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Test Case Description</label>
                    <Textarea
                      placeholder="Enter test case description..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Priority</label>
                    <Select
                      value={formData.priority}
                      onValueChange={(value: TestCasePriority) =>
                        setFormData({ ...formData, priority: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={handleCreateTestCase} disabled={!formData.name.trim()}>
                    Create Test Case
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Test Cases Grid */}
          <TestCaseSummary 
            testCases={testCases} 
            onEdit={handleEditTestCase}
            onDelete={handleDeleteTestCase}
          />

          {/* Action Buttons */}
          <div className="flex justify-between pt-6">
            <Button
              variant="outline"
              className="border-gray-200 text-gray-600"
              onClick={() => navigate(`/projects/${projectId}`)}
            >
              ← Back to Modules
            </Button>
          </div>

        {/* Edit Dialog */}
        {editingTestCase && (
          <Dialog open={!!editingTestCase} onOpenChange={() => setEditingTestCase(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Test Case</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Test Case Name</label>
                  <Input
                    placeholder="Enter test case name..."
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Test Case Description</label>
                  <Textarea
                    placeholder="Enter test case description..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Priority</label>
                  <Select
                    value={formData.priority}
                    onValueChange={(value: TestCasePriority) =>
                      setFormData({ ...formData, priority: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleUpdateTestCase} disabled={!formData.name.trim()}>
                  Update Test Case
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
};

export default TestCases;
