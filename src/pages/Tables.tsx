import { useState, useEffect } from "react";
import TableSelector from "@/components/TableSelector";
import { Button } from "@/components/ui/button";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProgressSteps } from "@/components/ProgressSteps";
import { useDatabase } from "@/lib/DatabaseContext";
import { databaseService } from "@/lib/database";
import { useToast } from "@/hooks/use-toast";

const steps = [
  { id: 1, title: "Connect", description: "Connect databases" },
  { id: 2, title: "Select", description: "Choose tables" },
  { id: 3, title: "Transform", description: "Apply operations" },
];

const Tables = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    sourceConnection,
    targetConnection,
    selectedSourceTables,
    selectedTargetTables,
    setSelectedSourceTables,
    setSelectedTargetTables
  } = useDatabase();
  const [availableSourceTables, setAvailableSourceTables] = useState<string[]>([]);
  const [availableTargetTables, setAvailableTargetTables] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTables = async () => {
      setLoading(true);
      try {
        if (sourceConnection) {
          const sourceTableList = await databaseService.getTables(sourceConnection);
          setAvailableSourceTables(sourceTableList);
        }

        if (targetConnection) {
          const targetTableList = await databaseService.getTables(targetConnection);
          setAvailableTargetTables(targetTableList);
        }
      } catch (error) {
        console.error('Failed to fetch tables:', error);
        toast({
          title: "Error",
          description: "Failed to fetch tables from database",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    if (sourceConnection || targetConnection) {
      fetchTables();
    } else {
      // Redirect back to connections if no connections are established
      navigate('/');
    }
  }, [sourceConnection, targetConnection, navigate, toast]);

  const canProceed = selectedSourceTables.length > 0 && selectedTargetTables.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Progress Steps */}
        <div className="mb-12">
          <ProgressSteps steps={steps} currentStep={2} completedSteps={[1]} />
        </div>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Select Tables</h1>
          <p className="text-muted-foreground">
            Choose which tables you want to include in the migration process.
          </p>
        </div>

        {/* Table Selectors */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <TableSelector
            type="source"
            tables={availableSourceTables}
            onTableSelect={setSelectedSourceTables}
            selectedTables={selectedSourceTables}
          />
          <TableSelector
            type="target"
            tables={availableTargetTables}
            onTableSelect={setSelectedTargetTables}
            selectedTables={selectedTargetTables}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate("/")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Connections
          </Button>
          <Button
            size="lg"
            disabled={!canProceed}
            onClick={() => navigate("/operations")}
            className="gap-2"
          >
            Continue to Operations
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Tables;
