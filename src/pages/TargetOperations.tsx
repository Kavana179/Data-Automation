import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import {
  Database,
  Filter,
  Group,
  Hash,
  Plus,
  SortAsc,
  Sigma,
  Eye,
  Merge
} from "lucide-react";

const operations = [
  { id: 'all', name: 'ALL', description: 'Select all records from a table', icon: Eye },
  { id: 'where', name: 'WHERE', description: 'Filter records with conditions', icon: Filter },
  { id: 'join', name: 'JOIN', description: 'Combine data from multiple tables', icon: Merge },
  { id: 'groupby', name: 'GROUP BY', description: 'Group records by columns', icon: Group },
  { id: 'orderby', name: 'ORDER BY', description: 'Sort records by columns', icon: SortAsc },
  { id: 'count', name: 'COUNT', description: 'Count number of records', icon: Hash },
  { id: 'sum', name: 'SUM', description: 'Calculate sum of values', icon: Sigma },
  { id: 'avg', name: 'AVG', description: 'Calculate average of values', icon: Sigma },
  { id: 'concat', name: 'CONCAT', description: 'Concatenate string values', icon: Plus },
];

const TargetOperations = () => {
  const navigate = useNavigate();

  const handleOperationClick = (operationId: string) => {
    navigate(`/target-query-builder?operation=${operationId}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Target Database Operations</h1>
          <p className="text-muted-foreground">
            Select an operation to build your query for the target database.
          </p>
        </div>

        {/* Operations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {operations.map((operation) => {
            const IconComponent = operation.icon;
            return (
              <Card
                key={operation.id}
                className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-primary"
                onClick={() => handleOperationClick(operation.id)}
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="h-12 w-12 rounded-lg bg-green-100 flex items-center justify-center">
                    <IconComponent className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{operation.name}</h3>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{operation.description}</p>
              </Card>
            );
          })}
        </div>

        {/* Back Button */}
        <div className="flex justify-start">
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate("/target")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Target Connection
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TargetOperations;