import { Settings } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Merge, Link2, Filter, ArrowRightLeft, Copy, CheckCircle2, Asterisk } from "lucide-react";
import { cn } from "@/lib/utils";

interface OperationsPanelProps {
  type: "source" | "target";
  onOperationsChange: (operations: string[]) => void;
  selectedOperations: string[];
}

const operations = [
  {
    id: "all",
    icon: Asterisk,
    name: "ALL",
    description: "SELECT * FROM table - copy all data"
  },
  {
    id: "join",
    icon: Merge,
    name: "Join Tables",
    description: "Combine tables using JOIN operations"
  },
  { 
    id: "concat",
    icon: Link2, 
    name: "Concat", 
    description: "Concatenate multiple tables"
  },
  { 
    id: "filter",
    icon: Filter, 
    name: "Filter", 
    description: "Apply WHERE conditions"
  },
  { 
    id: "transform",
    icon: ArrowRightLeft, 
    name: "Transform", 
    description: "Apply data transformations"
  },
  { 
    id: "duplicate",
    icon: Copy, 
    name: "Duplicate", 
    description: "Copy table structure and data"
  },
];

const OperationsPanel = ({ type, onOperationsChange, selectedOperations }: OperationsPanelProps) => {
  const toggleOperation = (id: string) => {
    if (selectedOperations.includes(id)) {
      onOperationsChange(selectedOperations.filter(op => op !== id));
    } else {
      onOperationsChange([...selectedOperations, id]);
    }
  };

  const title = type === "source" ? "Source Operations" : "Target Operations";
  const headerBg = type === "source" ? "from-blue-500 to-indigo-600" : "from-emerald-500 to-teal-600";
  const cardBg = type === "source" ? "bg-blue-50/30" : "bg-emerald-50/30";

  return (
    <Card className={`relative overflow-hidden border border-slate-200/60 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-500 ${cardBg} backdrop-blur-sm`}>
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-200/60">
          <div className={`relative p-3 rounded-xl bg-gradient-to-br ${headerBg} shadow-lg`}>
            <Settings className="h-6 w-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h3>
            <p className="text-sm text-slate-600 mt-0.5">Configure {type} data operations</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {operations.map((operation) => (
            <div
              key={operation.id}
              onClick={() => toggleOperation(operation.id)}
              className={cn(
                "group relative p-5 rounded-lg cursor-pointer transition-all duration-200",
                "border hover:shadow-card",
                selectedOperations.includes(operation.id)
                  ? "bg-primary/5 border-primary"
                  : "bg-card border-border hover:border-primary/30"
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className={cn(
                    "p-2.5 rounded-lg transition-all duration-200",
                    selectedOperations.includes(operation.id)
                      ? "bg-primary/10"
                      : "bg-muted"
                  )}>
                    <operation.icon className={cn(
                      "h-5 w-5 transition-colors duration-200",
                      selectedOperations.includes(operation.id)
                        ? "text-primary"
                        : "text-muted-foreground"
                    )} />
                  </div>
                  {selectedOperations.includes(operation.id) && (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  )}
                </div>
                
                <div>
                  <h4 className="font-semibold text-base text-foreground mb-1">{operation.name}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">{operation.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
};

export default OperationsPanel;
