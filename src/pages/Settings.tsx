import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

const Settings = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Settings</h1>
          <p className="text-muted-foreground">
            Configure your migration preferences and defaults.
          </p>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Migration Settings</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Auto-commit changes</Label>
                  <p className="text-sm text-muted-foreground">
                    Automatically commit changes after migration
                  </p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Backup before migration</Label>
                  <p className="text-sm text-muted-foreground">
                    Create backup of target database before migration
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Default Connection</h2>
            <div className="space-y-4">
              <div>
                <Label htmlFor="default-host">Default Host</Label>
                <Input id="default-host" placeholder="localhost" className="mt-2" />
              </div>
              <div>
                <Label htmlFor="default-port">Default Port</Label>
                <Input id="default-port" placeholder="5432" className="mt-2" />
              </div>
            </div>
          </Card>

          <div className="flex justify-end">
            <Button>Save Settings</Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
