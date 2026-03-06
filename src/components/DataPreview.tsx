import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Table as TableIcon } from "lucide-react";

interface DataPreviewProps {
  title: string;
  data: Record<string, any>[];
  columns?: string[];
  highlightColumns?: string[];
}

const DataPreview = ({
  title,
  data,
  columns,
  highlightColumns = [],
}: DataPreviewProps) => {
  const displayColumns = columns || (data.length > 0 ? Object.keys(data[0]) : []);
  const displayData = data.slice(0, 5); // Show max 5 rows

  return (
    <Card className="overflow-hidden">
      <div className="bg-muted px-4 py-3 border-b flex items-center gap-2">
        <TableIcon className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium text-sm">{title}</span>
        <Badge variant="secondary" className="ml-auto">
          {data.length} row{data.length !== 1 ? "s" : ""}
        </Badge>
      </div>

      <div className="overflow-auto max-h-80">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-muted-foreground w-12">
                #
              </th>
              {displayColumns.map((col) => (
                <th
                  key={col}
                  className={`px-4 py-2 text-left font-medium ${
                    highlightColumns.includes(col)
                      ? "text-green-600"
                      : "text-muted-foreground"
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayData.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-t hover:bg-muted/30 transition-colors"
              >
                <td className="px-4 py-2 text-muted-foreground">
                  {rowIndex + 1}
                </td>
                {displayColumns.map((col) => {
                  const value = row[col];
                  const isHighlighted = highlightColumns.includes(col);
                  
                  let displayValue = value;
                  if (value === null || value === undefined) {
                    displayValue = "NULL";
                  } else if (typeof value === "boolean") {
                    displayValue = value ? "true" : "false";
                  } else if (typeof value === "object") {
                    displayValue = JSON.stringify(value);
                  }

                  return (
                    <td
                      key={col}
                      className={`px-4 py-2 ${
                        isHighlighted
                          ? "bg-green-50 text-green-700 font-medium"
                          : ""
                      }`}
                    >
                      {String(displayValue)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {data.length > 5 && (
          <div className="px-4 py-2 text-center text-sm text-muted-foreground bg-muted/30">
            ... and {data.length - 5} more rows
          </div>
        )}
      </div>
    </Card>
  );
};

// Before/After comparison component
interface BeforeAfterPreviewProps {
  beforeData: Record<string, any>[];
  afterData: Record<string, any>[];
  schemaColumns: { name: string; type: string }[];
  newColumns?: string[];
}

export const BeforeAfterPreview = ({
  beforeData,
  afterData,
  schemaColumns,
  newColumns = [],
}: BeforeAfterPreviewProps) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DataPreview
          title="Before Transformation"
          data={beforeData}
          highlightColumns={[]}
        />
        <DataPreview
          title="After Transformation"
          data={afterData}
          highlightColumns={newColumns}
        />
      </div>

      {/* Transformation Summary */}
      <Card className="p-4">
        <h4 className="font-medium mb-2 flex items-center gap-2">
          <ArrowRight className="h-4 w-4" />
          Transformation Summary
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Rows Processed:</span>
            <p className="font-medium">{beforeData.length}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Columns Input:</span>
            <p className="font-medium">{schemaColumns.length}</p>
          </div>
          <div>
            <span className="text-muted-foreground">New Columns:</span>
            <p className="font-medium text-green-600">{newColumns.length}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Columns Output:</span>
            <p className="font-medium">
              {schemaColumns.length + newColumns.length}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default DataPreview;
