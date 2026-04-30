import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart3, FileText, Settings, TestTube, FolderOpen, ArrowRight, Sparkles, LayoutGrid } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseContext";

type WorkflowBlock = {
  id: string;
  title: string;
  description: string;
  phase: string;
  icon: typeof FileText;
  route?: string;
  cta?: string;
  disabled?: boolean;
  shellClass: string;
  iconClass: string;
  badgeClass: string;
  arrowClass: string;
};

const Home = () => {
  const navigate = useNavigate();
  const { project, module, testDescription } = useDatabase();

  const projectReady = Boolean(project && module);

  const workflowBlocks: WorkflowBlock[] = [
    {
      id: "feasibility",
      title: "Requirements & Feasibility Analysis",
      description: "Define requirements, assess feasibility, and validate automation scope",
      phase: "Phase 1",
      icon: FileText,
      disabled: true,
      shellClass: "from-slate-100 via-slate-50 to-white border-slate-200",
      iconClass: "bg-slate-700",
      badgeClass: "bg-slate-200 text-slate-700 hover:bg-slate-200",
      arrowClass: "text-slate-500"
    },
    {
      id: "planning",
      title: "Automation Planning",
      description: "Create projects, define modules, and organize test cases structure",
      phase: "Phase 2",
      icon: FolderOpen,
      route: "/planning",
      shellClass: "from-cyan-50 via-sky-50 to-white border-cyan-200",
      iconClass: "bg-cyan-600",
      badgeClass: "bg-cyan-100 text-cyan-700 hover:bg-cyan-100",
      arrowClass: "text-cyan-600"
    },
    {
      id: "development",
      title: "Automation Development",
      description: "Build test steps, create automation scripts, and develop test cases",
      phase: "Phase 3",
      icon: Settings,
      route: "/development",
      cta: "Start Development",
      disabled: !projectReady,
      shellClass: "from-emerald-50 via-green-50 to-white border-emerald-200",
      iconClass: "bg-emerald-600",
      badgeClass: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
      arrowClass: "text-emerald-600"
    },
    {
      id: "test-lab",
      title: "Test Lab",
      description: "Execute test suites, run automation scripts, and monitor test runs",
      phase: "Phase 4",
      icon: TestTube,
      route: "/test-lab-operations",
      cta: "Enter Test Lab",
      shellClass: "from-amber-50 via-orange-50 to-white border-amber-200",
      iconClass: "bg-amber-600",
      badgeClass: "bg-amber-100 text-amber-700 hover:bg-amber-100",
      arrowClass: "text-amber-600"
    },
    {
      id: "reporting",
      title: "Reporting",
      description: "View execution results, generate reports, and analyze test outcomes",
      phase: "Phase 5",
      icon: BarChart3,
      route: "/result",
      cta: "View Reports",
      shellClass: "from-rose-50 via-red-50 to-white border-rose-200",
      iconClass: "bg-rose-600",
      badgeClass: "bg-rose-100 text-rose-700 hover:bg-rose-100",
      arrowClass: "text-rose-600"
    },
    {
      id: "maintenance",
      title: "Maintenance",
      description: "Update tests, maintain scripts, and manage automation framework",
      phase: "Phase 6",
      icon: Settings,
      disabled: true,
      shellClass: "from-zinc-100 via-zinc-50 to-white border-zinc-200",
      iconClass: "bg-zinc-600",
      badgeClass: "bg-zinc-200 text-zinc-700 hover:bg-zinc-200",
      arrowClass: "text-zinc-500"
    }
  ];

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute top-40 -right-20 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl" />

      <div className="max-w-7xl mx-auto px-6 py-8 relative z-10">
        <div className="mb-10 rounded-2xl border border-border/30 bg-white/70 backdrop-blur-xl shadow-card p-8">
          <div>
            <Badge variant="secondary" className="mb-3 bg-slate-900 text-white hover:bg-slate-900">
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Control Center
            </Badge>
            <h3 className="text-4xl md:text-5xl font-bold text-slate-900 mb-2">QFast Data Automation</h3>
            <p className="text-base md:text-lg text-slate-600">
              Design, build, test, and report your migration flow from one dashboard.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-slate-700" />
            <h2 className="text-xl font-semibold text-slate-900">Workflow Blocks</h2>
          </div>
          <Badge variant="outline" className="border-slate-300 text-slate-700">
            {workflowBlocks.length} Phases
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workflowBlocks.map((block, index) => {
            const Icon = block.icon;
            const actionable = !block.disabled && Boolean(block.route);

            return (
              <Card
                key={block.id}
                className={[
                  "group border bg-gradient-to-br transition-all duration-300 overflow-hidden animate-slide-up",
                  block.shellClass,
                  actionable ? "cursor-pointer hover:-translate-y-1 hover:shadow-elevated" : "cursor-not-allowed opacity-60"
                ].join(" ")}
                style={{ animationDelay: `${index * 70}ms`, animationFillMode: "both" }}
                onClick={actionable ? () => navigate(block.route as string) : undefined}
              >
                <div className="flex flex-col space-y-1.5 p-6 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg transition-transform duration-300 ${block.iconClass} ${actionable ? "group-hover:scale-105" : ""}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold tracking-tight text-lg text-slate-900 leading-snug">
                        {block.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-6 pt-0">
                  <p className="text-slate-600 text-sm mb-4">{block.description}</p>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className={block.badgeClass}>{block.phase}</Badge>
                    <ArrowRight className={`w-4 h-4 transition-transform duration-300 ${block.arrowClass} ${actionable ? "group-hover:translate-x-1" : ""}`} />
                  </div>
                </div>

                {block.cta && actionable && (
                  <div className="p-6 pt-0 border-t border-slate-200/80">
                    <Button size="sm" className="w-full bg-slate-900 hover:bg-slate-800">
                      {block.cta}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {testDescription && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white/80 backdrop-blur-md p-4 text-sm text-slate-700 shadow-card">
            <span className="font-semibold text-slate-900">Active test context:</span> {testDescription}
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
