import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Database, CheckCircle2, Loader2 } from "lucide-react";
import { DatabaseCredentials } from "@/lib/DatabaseContext";

interface ConnectionCardProps {
  type: "source" | "target";
  onConnect: (credentials: DatabaseCredentials) => void;
  isConnected: boolean;
  isConnecting?: boolean;
}

const ConnectionCard = ({ type, onConnect, isConnected, isConnecting = false }: ConnectionCardProps) => {
  const [credentials, setCredentials] = useState<DatabaseCredentials>({
    type: "sqlserver",
    host: "",
    port: "1433",
    database: "",
    username: "",
    password: "",
  });

  const handleConnect = () => {
    onConnect(credentials);
  };

  const title = type === "source" ? "Source Database" : "Target Database";

  return (
    <Card className="relative overflow-hidden border border-border bg-card hover:border-primary/50 transition-all duration-300 hover:shadow-elevated">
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
            <h3 className="text-xl font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground">Configure connection details</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`${type}-dbtype`} className="text-sm font-medium">Database Type</Label>
            <Select
              value={credentials.type}
              onValueChange={(value: 'postgresql' | 'sqlserver') => {
                const defaultPort = value === 'postgresql' ? '5432' : '1433';
                setCredentials({
                  ...credentials,
                  type: value,
                  port: credentials.port === '5432' || credentials.port === '1433' ? defaultPort : credentials.port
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
              <Label htmlFor={`${type}-host`} className="text-sm font-medium">Host</Label>
              <Input
                id={`${type}-host`}
                placeholder="localhost"
                value={credentials.host}
                onChange={(e) => setCredentials({ ...credentials, host: e.target.value })}
                disabled={isConnected}
                className="h-10 bg-background border-border focus:border-primary transition-colors"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${type}-port`} className="text-sm font-medium">Port</Label>
              <Input
                id={`${type}-port`}
                placeholder="5432"
                value={credentials.port}
                onChange={(e) => setCredentials({ ...credentials, port: e.target.value })}
                disabled={isConnected}
                className="h-10 bg-background border-border focus:border-primary transition-colors"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${type}-database`} className="text-sm font-medium">Database</Label>
            <Input
              id={`${type}-database`}
              placeholder="database_name"
              value={credentials.database}
              onChange={(e) => setCredentials({ ...credentials, database: e.target.value })}
              disabled={isConnected}
              className="h-10 bg-background border-border focus:border-primary transition-colors"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${type}-username`} className="text-sm font-medium">Username</Label>
            <Input
              id={`${type}-username`}
              placeholder="username"
              value={credentials.username}
              onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
              disabled={isConnected}
              className="h-10 bg-background border-border focus:border-primary transition-colors"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${type}-password`} className="text-sm font-medium">Password</Label>
            <Input
              id={`${type}-password`}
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
  );
};

export default ConnectionCard;
