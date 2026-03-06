import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Database, Target, BarChart3, FileText, Settings, TestTube, FolderOpen, ArrowRight } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseContext";

const Home = () => {
  const navigate = useNavigate();
  const { project, module, sourceConnection, targetConnection, testDescription } = useDatabase();

  const getStatusBadge = (status: 'in-progress' | 'completed' | 'pending') => {
    switch (status) {
      case 'in-progress':
        return <Badge variant="secondary">In Progress</Badge>;
      case 'completed':
        return <Badge variant="default">Completed</Badge>;
      case 'pending':
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold text-foreground mb-4">QFast Data Automation</h1>
          <p className="text-xl text-muted-foreground">
            Configure your data migration workflow
          </p>
        </div>

        {/* Blocks */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Requirements Feasibility Block */}
          <Card className="transition-all duration-300 bg-gradient-to-br from-blue-50 to-indigo-100 border-blue-200 hover:border-blue-300 cursor-not-allowed opacity-50">
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Requirements & Feasibility Analysis</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">Define requirements, assess feasibility, and validate automation scope</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-100">Phase 1</Badge>
                <ArrowRight className="w-4 h-4 text-blue-500" />
              </div>
            </div>
          </Card>

          {/* Planning Block */}
          <Card className="transition-all duration-300 bg-gradient-to-br from-green-50 to-emerald-100 border-green-200 hover:border-green-300 cursor-pointer hover:shadow-lg" onClick={() => navigate("/planning")}>
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                  <FolderOpen className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Automation Planning</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">Create projects, define modules, and organize test cases structure</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-green-100 text-green-700 hover:bg-green-100">Phase 2</Badge>
                <ArrowRight className="w-4 h-4 text-green-500" />
              </div>
            </div>
          </Card>

          {/* Development Block */}
          <Card className={`transition-all duration-300 bg-gradient-to-br from-purple-50 to-violet-100 border-purple-200 hover:border-purple-300 ${(project && module) ? 'cursor-pointer hover:shadow-lg' : 'cursor-not-allowed opacity-50'}`} onClick={(project && module) ? () => navigate("/development") : undefined}>
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center">
                  <Settings className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Automation Development</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">Build test steps, create automation scripts, and develop test cases</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-purple-100 text-purple-700 hover:bg-purple-100">Phase 3</Badge>
                <ArrowRight className="w-4 h-4 text-purple-500" />
              </div>
            </div>
            {(project && module) && (
              <div className="p-6 pt-0 border-t">
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => navigate("/development")}
                >
                  Start Development
                </Button>
              </div>
            )}
          </Card>

          {/* Test Lab Block */}
          <Card className="transition-all duration-300 bg-gradient-to-br from-orange-50 to-amber-100 border-orange-200 hover:border-orange-300 cursor-pointer hover:shadow-lg" onClick={() => navigate("/test-lab-operations")}>
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center">
                  <TestTube className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Test Lab</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">Execute test suites, run automation scripts, and monitor test runs</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-orange-100 text-orange-700 hover:bg-orange-100">Phase 4</Badge>
                <ArrowRight className="w-4 h-4 text-orange-500" />
              </div>
            </div>
            <div className="p-6 pt-0 border-t">
              <Button
                size="sm"
                className="w-full"
                onClick={() => navigate("/test-lab-operations")}
              >
                Enter Test Lab
              </Button>
            </div>
          </Card>

          {/* Report Block */}
          <Card className="transition-all duration-300 bg-gradient-to-br from-pink-50 to-rose-100 border-pink-200 hover:border-pink-300 cursor-pointer hover:shadow-lg" onClick={() => navigate("/result")}>
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-pink-500 rounded-lg flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Reporting</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">View execution results, generate reports, and analyze test outcomes</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-pink-100 text-pink-700 hover:bg-pink-100">Phase 5</Badge>
                <ArrowRight className="w-4 h-4 text-pink-500" />
              </div>
            </div>
            <div className="p-6 pt-0 border-t">
              <Button
                size="sm"
                className="w-full"
                onClick={() => navigate("/result")}
              >
                View Reports
              </Button>
            </div>
          </Card>

          {/* Maintenance Block */}
          <Card className="transition-all duration-300 bg-gradient-to-br from-gray-50 to-slate-100 border-gray-200 hover:border-gray-300 cursor-not-allowed opacity-50">
            <div className="flex flex-col space-y-1.5 p-6 pb-3">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-gray-500 rounded-lg flex items-center justify-center">
                  <Settings className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold tracking-tight text-lg text-gray-900">Maintenance</h3>
                </div>
              </div>
            </div>
            <div className="p-6 pt-0">
              <p className="text-gray-600 text-sm mb-4">Update tests, maintain scripts, and manage automation framework</p>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="bg-gray-100 text-gray-700 hover:bg-gray-100">Phase 6</Badge>
                <ArrowRight className="w-4 h-4 text-gray-500" />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Home;