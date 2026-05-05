import { useState } from "react";
import ConnectionCard from "@/components/ConnectionCard";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { databaseService } from "@/lib/database";
import { useDatabase, DatabaseCredentials } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";

const Connections = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setSourceConnection, setTargetConnection } = useDatabase();
  const [sourceConnected, setSourceConnected] = useState(false);
  const [targetConnected, setTargetConnected] = useState(false);
  const [connecting, setConnecting] = useState<"source" | "target" | null>(null);

  const handleConnect = async (type: "source" | "target", credentials: DatabaseCredentials) => {
    setConnecting(type);

    try {
      const success = await databaseService.connect(credentials);

      if (success) {
        if (type === "source") {
          setSourceConnected(true);
          setSourceConnection(credentials);
        } else {
          setTargetConnected(true);
          setTargetConnection(credentials);
        }

        toast({
          title: "Connection Successful",
          description: `Successfully connected to ${type} database: ${credentials.database}`,
        });
      }
    } catch (error) {
      console.error(`${type} connection failed:`, error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : `Failed to connect to ${type} database. Please check your credentials.`;

      toast({
        title: "Connection Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setConnecting(null);
    }
  };


  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Database Connections</h1>
          <p className="text-muted-foreground">
            Configure your source and target database connections.
          </p>
        </div>

        {/* Connection Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ConnectionCard
            type="source"
            onConnect={(data) => handleConnect("source", data)}
            isConnected={sourceConnected}
            isConnecting={connecting === "source"}
          />
          <ConnectionCard
            type="target"
            onConnect={(data) => handleConnect("target", data)}
            isConnected={targetConnected}
            isConnecting={connecting === "target"}
          />
        </div>

        {/* Back Button */}
        <div className="flex justify-start mt-8">
          <Button
            variant="outline"
            onClick={() => navigate("/planning")}
          >
            Back to Planning
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Connections;
