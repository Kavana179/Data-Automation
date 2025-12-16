import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lightbulb, FolderPlus, Database } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";

const Planning = () => {
  const navigate = useNavigate();
  const { projects } = useDatabase();

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Card className="rounded-lg border text-card-foreground shadow-sm bg-white backdrop-blur-sm border-gray-200">
          <div className="flex flex-col space-y-1.5 p-6">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                <Lightbulb className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold tracking-tight text-2xl text-gray-900">Automation Planning</h3>
                <p className="text-gray-600">Organize your automation projects, modules, and test cases</p>
              </div>
            </div>
          </div>
          <div className="p-6 pt-0 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Projects Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm cursor-pointer hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-blue-50 to-indigo-100 border-blue-200 hover:border-blue-300">
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                      <FolderPlus className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Projects</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Create and manage automation projects. Organize your test automation efforts by project.</p>
                  <Button className="bg-blue-500 hover:bg-blue-600" onClick={() => navigate("/projects?context=planning")}>
                    Manage Projects
                  </Button>
                </div>
              </Card>

              {/* Modules Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm bg-gradient-to-br from-green-50 to-emerald-100 border-green-200">
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z"></path>
                      </svg>
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Modules</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Organize test cases into logical modules within projects for better structure.</p>
                  <p className="text-sm text-green-600 font-medium">Select a project first</p>
                </div>
              </Card>

              {/* Database Connections Card */}
              <Card className="rounded-lg border bg-card text-card-foreground shadow-sm cursor-pointer hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-purple-50 to-violet-100 border-purple-200 hover:border-purple-300">
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                      <Database className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="font-semibold tracking-tight text-lg text-gray-900">Database Connections</h3>
                  </div>
                </div>
                <div className="p-6 pt-0">
                  <p className="text-gray-600 text-sm mb-4">Configure source and target database connections for data migration and testing.</p>
                  <Button className="bg-purple-500 hover:bg-purple-600" onClick={() => navigate("/connections")}>
                    Configure Connections
                  </Button>
                </div>
              </Card>

            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-between mt-8">
          <Button variant="outline" size="lg" onClick={() => navigate("/")}>
            Back to Home
          </Button>
          {projects.length > 0 && (
            <Button size="lg" onClick={() => navigate("/development")}>
              Proceed to Development
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Planning;