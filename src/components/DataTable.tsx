import React from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

interface DataTableProps {
  tableName: string;
  columns: string[];
  data: any[];
  maxRows?: number;
  selectable?: boolean;
  onSelectionChange?: (selectedRows: any[]) => void;
}

const DataTable = ({ tableName, columns, data, maxRows = 10, selectable = false, onSelectionChange }: DataTableProps) => {
  const [selectedRows, setSelectedRows] = React.useState<Set<number>>(new Set());

  const displayData = data.slice(0, maxRows);

  const handleRowSelect = (rowIndex: number, checked: boolean) => {
    const newSelected = new Set(selectedRows);
    if (checked) {
      newSelected.add(rowIndex);
    } else {
      newSelected.delete(rowIndex);
    }
    setSelectedRows(newSelected);

    if (onSelectionChange) {
      const selectedData = Array.from(newSelected).map(index => displayData[index]);
      onSelectionChange(selectedData);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    const newSelected = checked ? new Set(displayData.map((_, index) => index)) : new Set<number>();
    setSelectedRows(newSelected);

    if (onSelectionChange) {
      const selectedData = checked ? displayData : [];
      onSelectionChange(selectedData);
    }
  };

  return (
    <Card className="overflow-hidden border border-slate-200/60 rounded-xl">
      <div className="p-4 bg-slate-50/80 border-b border-slate-200/60">
        <h4 className="font-semibold text-slate-800">{tableName}</h4>
        <p className="text-sm text-slate-600">
          {data.length} rows • {columns.length} columns
          {data.length > maxRows && ` (showing first ${maxRows})`}
          {selectable && ` • ${selectedRows.size} selected`}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-100/80">
            <tr>
              {selectable && (
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider border-b border-slate-200/60">
                  <Checkbox
                    checked={selectedRows.size === displayData.length && displayData.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column}
                  className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider border-b border-slate-200/60"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200/60">
            {displayData.map((row, index) => (
              <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                {selectable && (
                  <td className="px-4 py-3 text-sm text-slate-900 border-b border-slate-100/60">
                    <Checkbox
                      checked={selectedRows.has(index)}
                      onCheckedChange={(checked) => handleRowSelect(index, checked as boolean)}
                    />
                  </td>
                )}
                {columns.map((column) => (
                  <td
                    key={column}
                    className="px-4 py-3 text-sm text-slate-900 border-b border-slate-100/60"
                  >
                    {row[column]?.toString() || ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.length === 0 && (
        <div className="p-8 text-center text-slate-500">
          <p>No data available</p>
        </div>
      )}
    </Card>
  );
};

export default DataTable;