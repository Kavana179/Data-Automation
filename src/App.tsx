import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Menu } from "lucide-react";
import { DatabaseProvider } from "@/lib/DatabaseContext";
import Home from "./pages/Home";
import Planning from "./pages/Planning";
import Projects from "./pages/Projects";
import Modules from "./pages/Modules";
import TestCases from "./pages/TestCases";
import Development from "./pages/Development";
import Connections from "./pages/Connections";
import SourceConnection from "./pages/SourceConnection";
import TargetConnection from "./pages/TargetConnection";
import SourceOperations from "./pages/SourceOperations";
import TargetOperations from "./pages/TargetOperations";
import QueryBuilder from "./pages/QueryBuilder";
import Result from "./pages/Result";
import TestCase from "./pages/TestCase";
import TestLabOperations from "./pages/TestLabOperations";
import TestLabQueryBuilder from "./pages/TestLabQueryBuilder";
import Operations from "./pages/Operations";
import Settings from "./pages/Settings";
import Migration from "./pages/Migration";
import TransformAssistant from "./pages/TransformAssistant";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <DatabaseProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <SidebarProvider>
            <div className="flex min-h-screen w-full bg-background">
              <AppSidebar />
              <div className="flex-1 flex flex-col">
                <header className="h-16 border-b border-border bg-card flex items-center px-6">
                  <SidebarTrigger className="mr-4">
                    <Menu className="h-5 w-5" />
                  </SidebarTrigger>
                  <div className="flex items-center justify-between w-full">
                    <h3 className="text-xl font-semibold text-foreground">QFast Data Automation</h3>
                  </div>
                </header>
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/planning" element={<Planning />} />
                    <Route path="/projects" element={<Projects />} />
                    <Route path="/projects/:projectId" element={<Modules />} />
                    <Route path="/projects/:projectId/modules/:moduleId" element={<TestCases />} />
                    <Route path="/projects/:projectId/modules/:moduleId/testcases/:testCaseId" element={<TestCase />} />
                    <Route path="/development" element={<Development />} />
                    <Route path="/connections" element={<Connections />} />
                    <Route path="/source" element={<SourceConnection />} />
                    <Route path="/target" element={<TargetConnection />} />
                    <Route path="/source-operations" element={<SourceOperations />} />
                    <Route path="/target-operations" element={<TargetOperations />} />
                    <Route path="/source-query-builder" element={<QueryBuilder />} />
                    <Route path="/target-query-builder" element={<QueryBuilder />} />
                    <Route path="/result" element={<Result />} />
                    <Route path="/testcase" element={<TestCase />} />
                    <Route path="/test-lab-operations" element={<TestLabOperations />} />
                    <Route path="/test-lab-query-builder" element={<TestLabQueryBuilder />} />
                    <Route path="/operations" element={<Operations />} />
                    <Route path="/migration" element={<Migration />} />
                    <Route path="/transform-assistant" element={<TransformAssistant />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </main>
              </div>
            </div>
          </SidebarProvider>
        </BrowserRouter>
      </TooltipProvider>
    </DatabaseProvider>
  </QueryClientProvider>
);

export default App;
