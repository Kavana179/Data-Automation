import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table2, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface TableSelectorProps {
  type: "source" | "target";
  tables: string[];
  onTableSelect: (tables: string[]) => void;
  selectedTables: string[];
}

const TableSelector = ({ type, tables, onTableSelect, selectedTables }: TableSelectorProps) => {
  const [currentSelection, setCurrentSelection] = useState<string>("");

  const handleAddTable = () => {
    if (currentSelection && !selectedTables.includes(currentSelection)) {
      onTableSelect([...selectedTables, currentSelection]);
      setCurrentSelection("");
    }
  };

  const handleRemoveTable = (table: string) => {
    onTableSelect(selectedTables.filter(t => t !== table));
  };

  const title = type === "source" ? "Source Tables" : "Target Tables";
  const bgGradient = type === "source" ? "from-primary/5 to-transparent" : "from-accent/5 to-transparent";

  return (
    <Card className="relative overflow-hidden shadow-xl hover:shadow-2xl hover:scale-[1.01] transition-all duration-500 bg-white/95 backdrop-blur-sm border border-slate-200/60 rounded-2xl animate-slide-up">
      <div className={`absolute inset-0 bg-gradient-to-br ${bgGradient} opacity-30 rounded-2xl`} />
      <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent rounded-2xl" />

      <div className="relative p-8 space-y-6">
        <div className="flex items-center gap-4 pb-3">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl opacity-20 blur-xl" />
            <div className="relative p-3 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
              <Table2 className="h-6 w-6 text-white" />
            </div>
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h3>
            <p className="text-sm text-slate-600 mt-0.5">Select tables for migration</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="flex-1 space-y-2">
              <Label className="text-sm font-medium">Available Tables</Label>
              <Select value={currentSelection} onValueChange={setCurrentSelection}>
                <SelectTrigger className="h-11 font-mono text-sm">
                  <SelectValue placeholder="Select a table..." />
                </SelectTrigger>
                <SelectContent className="z-50">
                  {tables.map((table) => (
                    <SelectItem key={table} value={table} disabled={selectedTables.includes(table)}>
                      {table}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={handleAddTable}
                disabled={!currentSelection}
                size="icon"
                className="h-11 w-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed rounded-xl"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {selectedTables.length > 0 && (
            <div className="space-y-3">
              <Label className="text-sm font-medium flex items-center gap-2">
                Selected Tables
                <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  {selectedTables.length}
                </span>
              </Label>
              <div className="flex flex-wrap gap-2 p-4 rounded-xl bg-slate-50/80 min-h-[80px] border border-slate-200/60">
                {selectedTables.map((table) => (
                  <Badge
                    key={table}
                    variant="secondary"
                    className="cursor-pointer hover:bg-destructive/20 hover:text-destructive hover:border-destructive/50 transition-all px-3 py-1.5 text-sm font-mono font-medium border-2 hover:scale-105"
                    onClick={() => handleRemoveTable(table)}
                  >
                    {table}
                    <span className="ml-2 text-base">×</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};

export default TableSelector;

