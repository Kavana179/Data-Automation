import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { databaseService } from "@/lib/database";
import { useDatabase, DatabaseCredentials } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Database, CheckCircle2, Loader2 } from "lucide-react";

const SourceConnection = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setSourceConnection } = useDatabase();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [credentials, setCredentials] = useState<DatabaseCredentials>({
    type: "sqlserver",
    host: "localhost",
    port: "1433", // Fixed port
    database: "",
    username: "",
    password: "",
  });

  const handleConnect = async () => {
    setIsConnecting(true);

    try {
      const success = await databaseService.connect(credentials);

      if (success) {
        setIsConnected(true);
        setSourceConnection(credentials);

        toast({
          title: "Connection Successful",
          description: `Successfully connected to source database: ${credentials.database}`,
        });

        // Navigate back to home page after successful connection
        setTimeout(() => {
          navigate("/");
        }, 1500);
      }
    } catch (error) {
      console.error("Source connection failed:", error);

      toast({
        title: "Connection Failed",
        description: "Failed to connect to source database. Please check your credentials.",
        variant: "destructive",
      });
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Source Database Connection</h1>
          <p className="text-muted-foreground">
            Configure your source database connection details.
          </p>
        </div>

        {/* Connection Card */}
        <Card className="relative overflow-hidden border border-border bg-card hover:border-primary/50 transition-all duration-300 hover:shadow-elevated max-w-2xl mx-auto">
          <div className="absolute top-4 right-4">
            {isConnected && (
              <div className="flex items-center gap-2 text-sm text-success">
                <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                <span className="font-medium">Connected</span>
              </div>
            )}
          </div>

          <div className="p-6 space-y-6">
            <div className="flex items-center gap-4 pb-4 border-b border-border">
              <div className="h-12 w-12 rounded-lg bg-gradient-primary flex items-center justify-center">
                <Database className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground">Source Database</h3>
                <p className="text-sm text-muted-foreground">Configure connection details</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="dbtype" className="text-sm font-medium">Database Type</Label>
                <Select
                  value={credentials.type}
                  onValueChange={(value: 'postgresql' | 'sqlserver') => {
                    setCredentials({
                      ...credentials,
                      type: value,
                    });
                  }}
                >
                  <SelectTrigger className="bg-background border-border focus:border-primary transition-colors">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sqlserver">SQL Server</SelectItem>
                    <SelectItem value="postgresql">PostgreSQL</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="host" className="text-sm font-medium">Host</Label>
                  <Input
                    id="host"
                    placeholder="localhost"
                    value={credentials.host}
                    onChange={(e) => setCredentials({ ...credentials, host: e.target.value })}
                    disabled={isConnected}
                    className="h-10 bg-background border-border focus:border-primary transition-colors"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="port" className="text-sm font-medium">Port</Label>
                  <Input
                    id="port"
                    value="1433"
                    disabled
                    className="h-10 bg-background border-border focus:border-primary transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="database" className="text-sm font-medium">Database</Label>
                <Input
                  id="database"
                  placeholder="database_name"
                  value={credentials.database}
                  onChange={(e) => setCredentials({ ...credentials, database: e.target.value })}
                  disabled={isConnected}
                  className="h-10 bg-background border-border focus:border-primary transition-colors"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-medium">Username</Label>
                <Input
                  id="username"
                  placeholder="username"
                  value={credentials.username}
                  onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
                  disabled={isConnected}
                  className="h-10 bg-background border-border focus:border-primary transition-colors"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={credentials.password}
                  onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
                  disabled={isConnected}
                  className="h-10 bg-background border-border focus:border-primary transition-colors"
                />
              </div>
            </div>

            <Button
              onClick={handleConnect}
              disabled={isConnected || isConnecting}
              className="w-full gap-2"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : isConnected ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Connected
                </>
              ) : (
                <>
                  <Database className="h-4 w-4" />
                  Connect Database
                </>
              )}
            </Button>
          </div>
        </Card>

      </div>
    </div>
  );
};

export default SourceConnection;