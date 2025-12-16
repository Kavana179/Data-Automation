import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FolderOpen, SquarePen, Trash2, Calendar, User, Target } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";

const Projects = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const isReadOnly = searchParams.get('readonly') === 'true';
  const context = searchParams.get('context');
  const { projects, addProject, updateProject, deleteProject } = useDatabase();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingProject, setEditingProject] = useState<any>(null);
  const [formData, setFormData] = useState({ name: "", description: "" });

  const handleCreateProject = () => {
    if (formData.name.trim()) {
      addProject({
        name: formData.name,
        description: formData.description
      });
      toast({
        title: "Created",
        description: "Project created successfully",
      });
      setFormData({ name: "", description: "" });
      setShowCreateDialog(false);
    }
  };

  const handleEditProject = (project: any) => {
    setEditingProject(project);
    setFormData({ name: project.name, description: project.description });
  };

  const handleUpdateProject = () => {
    if (editingProject && formData.name.trim()) {
      updateProject(editingProject.id, {
        name: formData.name,
        description: formData.description
      });
      toast({
        title: "Updated",
        description: "Project updated successfully",
      });
      setEditingProject(null);
      setFormData({ name: "", description: "" });
    }
  };

  const handleDeleteProject = (id: string) => {
    deleteProject(id);
    toast({
      title: "Deleted",
      description: "Project deleted successfully",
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
              <button className="hover:text-blue-600 hover:underline">
                Projects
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

          {/* Header Card */}
          <div className="space-y-4">
            <Card className="rounded-lg border text-card-foreground shadow-sm bg-white backdrop-blur-sm border-gray-200">
              <div className="flex flex-col space-y-1.5 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold tracking-tight text-2xl text-gray-900 flex items-center space-x-2">
                      <FolderOpen className="w-6 h-6 text-blue-600" />
                      <span>Project Management</span>
                    </h3>
                    <p className="text-gray-600 mt-2">Create and manage your test automation projects</p>
                  </div>
                  {!isReadOnly && (
                    <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                      <DialogTrigger asChild>
                        <Button className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600">
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus w-4 h-4 mr-2">
                            <path d="M5 12h14"></path>
                            <path d="M12 5v14"></path>
                          </svg>
                          Create Project
                        </Button>
                      </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Create New Project</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-medium mb-2">Project Name</label>
                              <Input
                                placeholder="Enter project name..."
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium mb-2">Project Description</label>
                              <Textarea
                                placeholder="Enter project description..."
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                rows={3}
                              />
                            </div>
                            <Button onClick={handleCreateProject} disabled={!formData.name.trim()}>
                              Create Project
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    )}
                </div>
              </div>
            </Card>

            {/* Projects Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((project) => (
                <Card
                  key={project.id}
                  className="rounded-lg border text-card-foreground shadow-sm cursor-pointer transition-all duration-200 hover:scale-105 bg-white hover:bg-gray-50 border-gray-200 backdrop-blur-sm"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (isReadOnly) params.set('readonly', 'true');
                    if (context) params.set('context', context);
                    const queryString = params.toString();
                    navigate(`/projects/${project.id}${queryString ? '?' + queryString : ''}`);
                  }}
                >
                  <div className="flex flex-col space-y-1.5 p-6 pb-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold tracking-tight text-lg text-gray-900">{project.name}</h3>
                      {!isReadOnly && (
                        <div className="flex space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="hover:bg-accent h-9 rounded-md px-3 text-gray-600 hover:text-gray-900"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditProject(project);
                            }}
                          >
                            <SquarePen className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="hover:bg-accent h-9 rounded-md px-3 text-red-600 hover:text-red-800"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProject(project.id);
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="p-6 pt-0">
                    <p className="text-gray-600 text-sm mb-4">{project.description || 'No description'}</p>
                    <div className="space-y-2">
                      <div className="flex items-center text-xs text-gray-600">
                        <Calendar className="w-3 h-3 mr-1" />
                        <span>Created: {project.createdAt}</span>
                      </div>
                      <div className="flex items-center text-xs text-gray-600">
                        <User className="w-3 h-3 mr-1" />
                        <span>By: {project.createdBy}</span>
                      </div>
                      <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent hover:bg-secondary/80 ${project.status === 'Active' ? 'bg-green-500/20 text-green-600' : 'bg-red-500/20 text-red-600'}`}>
                        {project.status}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Back Button */}
            <div className="flex justify-start">
              <Button
                variant="outline"
                className="border-gray-200 text-gray-600"
                onClick={() => navigate("/planning")}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-left w-4 h-4 mr-2">
                  <path d="m12 19-7-7 7-7"></path>
                  <path d="M19 12H5"></path>
                </svg>
                Back
              </Button>
            </div>
          </div>
        </div>

        {/* Edit Dialog */}
        {editingProject && (
          <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Project</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Project Name</label>
                  <Input
                    placeholder="Enter project name..."
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Project Description</label>
                  <Textarea
                    placeholder="Enter project description..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <Button onClick={handleUpdateProject} disabled={!formData.name.trim()}>
                  Update Project
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
};

export default Projects;