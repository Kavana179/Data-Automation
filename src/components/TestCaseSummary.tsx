import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TestTube, PenLine, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

export type TestCasePriority = "High" | "Medium" | "Low";

export interface TestCaseOverview {
  name: string;
  description: string;
  priority: TestCasePriority;
  id?: string;
  projectId?: string;
  moduleId?: string;
  createdAt?: string;
  status?: string;
}

const priorityStyles: Record<TestCasePriority, string> = {
  High: "bg-rose-50 text-rose-700 border-rose-100",
  Medium: "bg-amber-50 text-amber-700 border-amber-100",
  Low: "bg-emerald-50 text-emerald-700 border-emerald-100",
};

const priorityLabel: Record<TestCasePriority, string> = {
  High: "High priority",
  Medium: "Medium priority",
  Low: "Low priority",
};

export function normalizeTestCase(
  record: Record<string, unknown>,
  projectId?: string,
  moduleId?: string,
): TestCaseOverview {
  const priority =
    record.priority === "Low" || record.priority === "High" ? record.priority : "Medium";

  return {
    name: `${record.name ?? "Untitled test case"}`,
    description: `${record.description ?? "No description provided."}`,
    priority,
    id: typeof record.id === "string" ? record.id : undefined,
    projectId: typeof projectId === "string" ? projectId : undefined,
    moduleId: typeof moduleId === "string" ? moduleId : undefined,
    createdAt: typeof record.createdAt === "string" ? record.createdAt : undefined,
    status: typeof record.status === "string" ? record.status : undefined,
  };
}

export function TestCaseSummary({
  testCases,
  className,
  onEdit,
  onDelete,
  onClick,
}: {
  testCases: TestCaseOverview[];
  className?: string;
  onEdit?: (testCase: TestCaseOverview) => void;
  onDelete?: (testCaseId: string) => void;
  onClick?: (testCase: TestCaseOverview) => void;
}) {
  const navigate = useNavigate();
  if (!testCases.length) {
    return (
      <div className="rounded-lg border border-dashed border-muted-foreground/40 bg-background px-6 py-8 text-center text-sm text-muted-foreground">
        No test cases yet. Save one using the tile on the left to see it listed here.
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {testCases.map((testCase) => (
        <Card
          key={testCase.id ?? testCase.name}
          className="rounded-lg border text-card-foreground shadow-sm transition-all duration-200 cursor-pointer hover:shadow-lg hover:border-blue-300 bg-white"
          onClick={() => {
            if (onClick) {
              onClick(testCase);
            } else if (testCase.id) {
              navigate(`/migration?projectId=${testCase.projectId || ''}&moduleId=${testCase.moduleId || ''}&testCaseId=${testCase.id}`);
            }
          }}
        >
          <div className="flex flex-col space-y-1.5 p-6 pb-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold tracking-tight text-lg flex items-center space-x-2">
              <TestTube className="w-5 h-5 text-blue-500" />
              <span>{testCase.name}</span>
            </h3>
            {onEdit && onDelete && (
              <div className="flex space-x-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hover:bg-accent hover:text-accent-foreground h-9 rounded-md px-3"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(testCase);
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
                    onDelete(testCase.id || "");
                  }}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="p-6 pt-0">
          <p className="text-gray-600 text-sm">{testCase.description || 'No description'}</p>
        </div>
        <div className="px-6 pb-6 flex items-center gap-2">
          <Badge className={`border ${priorityStyles[testCase.priority]}`}>
            {priorityLabel[testCase.priority]}
          </Badge>
          {testCase.status && (
            <span className="rounded-full border border-muted-foreground/30 px-3 py-1 text-xs">
              {testCase.status}
            </span>
          )}
          {testCase.createdAt && (
            <span className="rounded-full border border-muted-foreground/30 px-3 py-1 text-xs">
              Created {testCase.createdAt}
            </span>
          )}
        </div>
        </Card>
      ))}
    </div>
  );
}
