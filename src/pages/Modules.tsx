import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Layers, Package, PenLine, Trash2, Target } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";

const Modules = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projectId } = useParams();
  const { toast } = useToast();
  const isPlanningContext = searchParams.get('context') === 'planning';
  const isReadOnly = searchParams.get('readonly') === 'true';
  const { projects, addModule, updateModule, deleteModule } = useDatabase();

  const project = projects.find(p => p.id === projectId);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingModule, setEditingModule] = useState<any>(null);
  const [formData, setFormData] = useState({ name: "", description: "" });
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);

  if (!project) {
    return <div>Project not found</div>;
  }

  const handleCreateModule = () => {
    if (formData.name.trim()) {
      addModule(project.id, {
        name: formData.name,
        description: formData.description
      });
      toast({
        title: "Created",
        description: "Module created successfully",
      });
      setFormData({ name: "", description: "" });
      setShowCreateDialog(false);
    }
  };

  const handleEditModule = (module: any) => {
    setEditingModule(module);
    setFormData({ name: module.name, description: module.description });
  };

  const handleUpdateModule = () => {
    if (editingModule && formData.name.trim()) {
      updateModule(project.id, editingModule.id, {
        name: formData.name,
        description: formData.description
      });
      toast({
        title: "Updated",
        description: "Module updated successfully",
      });
      setEditingModule(null);
      setFormData({ name: "", description: "" });
    }
  };

  const handleDeleteModule = (moduleId: string) => {
    deleteModule(project.id, moduleId);
    toast({
      title: "Deleted",
      description: "Module deleted successfully",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="space-y-6">
          {/* Breadcrumb and Home Button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/planning")}>
                Automation Planning
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/projects")}>
                Projects
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline">
                {project.name}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                className="justify-center gap-2 whitespace-nowrap rounded-md font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 h-10 px-4 py-2 flex items-center space-x-2 text-sm bg-blue-500 text-white hover:bg-blue-600"
                onClick={() => navigate("/")}
              >
                <Target className="w-4 h-4" />
                <span className="hidden sm:inline">Home</span>
              </Button>
            </div>
          </div>

          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 flex items-center space-x-3">
                <Layers className="w-8 h-8 text-blue-500" />
                <span>Modules Management</span>
              </h2>
              <p className="text-gray-600 mt-1">Project: <span className="font-medium text-blue-600">{project.name}</span></p>
            </div>
            {!isReadOnly && (
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus w-4 h-4 mr-2">
                      <path d="M5 12h14"></path>
                      <path d="M12 5v14"></path>
                    </svg>
                    Create Module
                  </Button>
                </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Module</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Module Name</label>
                        <Input
                          placeholder="Enter module name..."
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Module Description</label>
                        <Textarea
                          placeholder="Enter module description..."
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          rows={3}
                        />
                      </div>
                      <Button onClick={handleCreateModule} disabled={!formData.name.trim()}>
                        Create Module
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
          </div>

          {/* Modules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {project.modules.map((module) => (
              <Card
                key={module.id}
                className={`rounded-lg border text-card-foreground shadow-sm transition-all duration-200 cursor-pointer hover:shadow-lg bg-white ${
                  selectedModuleId === module.id 
                    ? 'border-blue-500 ring-2 ring-blue-500' 
                    : 'border-gray-200 hover:border-blue-300'
                }`}
                onClick={() => setSelectedModuleId(module.id)}
              >
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold tracking-tight text-lg flex items-center space-x-2">
                      <Package className="w-5 h-5 text-blue-500" />
                      <span>{module.name}</span>
                    </h3>
                    {!isReadOnly && (
                      <div className="flex space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hover:bg-accent hover:text-accent-foreground h-9 rounded-md px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditModule(module);
                          }}
                        >
                          <PenLine className="w-4 h-4 text-blue-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hover:bg-accent hover:text-accent-foreground h-9 rounded-md px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteModule(module.id);
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm">{module.description || 'No description'}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-6">
            <Button
              variant="outline"
              className="border-gray-200 text-gray-600"
              onClick={() => navigate(isPlanningContext ? "/planning" : "/projects")}
            >
              ← Back {isPlanningContext ? "to Planning" : "to Projects"}
            </Button>
            {!isPlanningContext && !isReadOnly && (
              <Button
                className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                disabled={!selectedModuleId}
                onClick={() => selectedModuleId && navigate(`/projects/${projectId}/modules/${selectedModuleId}`)}
              >
                Next: Test Cases →
              </Button>
            )}
          </div>
        </div>

        {/* Edit Dialog */}
        {editingModule && (
          <Dialog open={!!editingModule} onOpenChange={() => setEditingModule(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Module</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Module Name</label>
                  <Input
                    placeholder="Enter module name..."
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Module Description</label>
                  <Textarea
                    placeholder="Enter module description..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <Button onClick={handleUpdateModule} disabled={!formData.name.trim()}>
                  Update Module
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
};

export default Modules;