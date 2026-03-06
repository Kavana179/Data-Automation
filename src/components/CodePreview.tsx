import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, RefreshCw, Edit3, FileCode } from "lucide-react";

interface CodePreviewProps {
  code: string;
  description?: string;
  onEdit?: (newCode: string) => void;
  onRegenerate?: () => void;
  columnsUsed?: string[];
  columnsCreated?: string[];
  isGenerating?: boolean;
}

const CodePreview = ({
  code,
  description,
  onEdit,
  onRegenerate,
  columnsUsed = [],
  columnsCreated = [],
  isGenerating = false,
}: CodePreviewProps) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedCode, setEditedCode] = useState(code);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = () => {
    setIsEditing(false);
    onEdit?.(editedCode);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedCode(code);
  };

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="bg-muted px-4 py-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileCode className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium text-sm">Generated Transformation Code</span>
          {description && (
            <Badge variant="secondary" className="ml-2">
              {description}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={copied}
          >
            {copied ? (
              <Check className="h-4 w-4 text-green-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
          </Button>
          {onRegenerate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRegenerate}
              disabled={isGenerating}
            >
              <RefreshCw className={`h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
              <span className="ml-1">Regenerate</span>
            </Button>
          )}
          {onEdit && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Edit3 className="h-4 w-4" />
              <span className="ml-1">Edit</span>
            </Button>
          )}
        </div>
      </div>

      {/* Column Info */}
      {(columnsUsed.length > 0 || columnsCreated.length > 0) && (
        <div className="px-4 py-2 bg-muted/50 border-b flex flex-wrap gap-2 text-xs">
          {columnsUsed.length > 0 && (
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Uses:</span>
              {columnsUsed.map((col) => (
                <Badge key={col} variant="outline" className="text-xs">
                  {col}
                </Badge>
              ))}
            </div>
          )}
          {columnsCreated.length > 0 && (
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Creates:</span>
              {columnsCreated.map((col) => (
                <Badge key={col} variant="secondary" className="text-xs bg-green-100">
                  {col}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Code Content */}
      <div className="bg-slate-950 p-4 overflow-auto max-h-96">
        {isEditing ? (
          <div className="space-y-2">
            <textarea
              value={editedCode}
              onChange={(e) => setEditedCode(e.target.value)}
              className="w-full h-64 bg-slate-900 text-green-400 font-mono text-sm p-4 rounded-md border border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              spellCheck={false}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleCancelEdit}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveEdit}>
                Save Changes
              </Button>
            </div>
          </div>
        ) : (
          <pre className="text-green-400 font-mono text-sm whitespace-pre-wrap">
            <code>{code}</code>
          </pre>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 bg-muted/50 border-t text-xs text-muted-foreground">
        💡 You can edit the code manually to customize the transformation
      </div>
    </Card>
  );
};

export default CodePreview;
