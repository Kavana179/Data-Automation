import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TestTube, Database, Target, Eye, PenLine, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useDatabase } from "@/lib/DatabaseContext";
import { useToast } from "@/hooks/use-toast";

const TestCases = () => {
  const navigate = useNavigate();
  const { projectId, moduleId } = useParams();
  const { toast } = useToast();
  const { projects, sourceConnection, updateTestCase, deleteTestCase } = useDatabase();

  const project = projects.find(p => p.id === projectId);
  const module = project?.modules.find(m => m.id === moduleId);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingTestCase, setEditingTestCase] = useState<any>(null);
  const [editFormData, setEditFormData] = useState({
    name: "",
    description: "",
    priority: "Medium" as "Low" | "Medium" | "High",
    // WHERE operation fields
    whereColumn: "",
    whereOperator: "=" as "=" | "<" | ">" | "LIKE" | "IN",
    whereValue: "",
    // JOIN operation fields
    joinType: "INNER" as "INNER" | "LEFT",
    joinTable: "",
    joinColumn1: "",
    joinColumn2: "",
    // ORDER BY field
    orderDirection: "ASC" as "ASC" | "DESC"
  });

  if (!project || !module) {
    return <div>Project or module not found</div>;
  }

  const handleEditTestCase = (testCase: any) => {
    setEditingTestCase(testCase);
    setEditFormData({
      name: testCase.name,
      description: testCase.description,
      priority: testCase.priority,
      whereColumn: testCase.whereColumn || "",
      whereOperator: testCase.whereOperator || "=",
      whereValue: testCase.whereValue || "",
      joinType: testCase.joinType || "INNER",
      joinTable: testCase.joinTable || "",
      joinColumn1: testCase.joinColumn1 || "",
      joinColumn2: testCase.joinColumn2 || "",
      orderDirection: testCase.orderDirection || "ASC"
    });
    setShowEditDialog(true);
  };

  // Query generation function (simplified version from Development.tsx)
  const generateQuery = (tableName: string, operation: string, data: any) => {
    if (!tableName) return "";

    switch (operation) {
      case "ALL":
        return `SELECT * FROM ${tableName}`;

      case "COUNT":
        return `SELECT COUNT(*) as count FROM ${tableName}`;

      case "SUM":
        return `SELECT SUM(*) as total_sum FROM ${tableName}`;

      case "AVG":
        return `SELECT AVG(*) FROM ${tableName}`;

      case "MIN":
        return `SELECT MIN(*) FROM ${tableName}`;

      case "MAX":
        return `SELECT MAX(*) FROM ${tableName}`;

      case "GROUP BY":
        return `SELECT *, COUNT(*) as count FROM ${tableName} GROUP BY id`;

      case "DISTINCT":
        return `SELECT DISTINCT * FROM ${tableName}`;

      case "WHERE":
        if (!data?.whereColumn || !data?.whereValue) return "";
        let whereClause = '';
        if (data.whereOperator === 'IN') {
          const values = data.whereValue.split(',').map((v: string) => `'${v.trim()}'`).join(', ');
          whereClause = `${data.whereColumn} IN (${values})`;
        } else if (data.whereOperator === 'LIKE') {
          whereClause = `${data.whereColumn} LIKE '${data.whereValue}'`;
        } else {
          whereClause = `${data.whereColumn} ${data.whereOperator} '${data.whereValue}'`;
        }
        return `SELECT * FROM ${tableName} WHERE ${whereClause}`;

      case "ORDER BY":
        const direction = data ? data.orderDirection : "ASC";
        return `SELECT * FROM ${tableName} ORDER BY id ${direction}`;

      case "JOIN":
        if (!data?.joinTable || !data?.joinColumn1 || !data?.joinColumn2) return "";
        return `SELECT * FROM ${tableName} ${data.joinType} JOIN ${data.joinTable} ON ${tableName}.${data.joinColumn1} = ${data.joinTable}.${data.joinColumn2}`;

      case "CONCAT":
        return `SELECT CONCAT(*) FROM ${tableName}`;

      default:
        return `SELECT * FROM ${tableName}`;
    }
  };

  const handleUpdateTestCase = () => {
    if (editingTestCase && editFormData.name.trim()) {
      // Regenerate queries based on updated configuration
      const sourceQuery = generateQuery(editingTestCase.sourceTable, editingTestCase.operation, editFormData);
      const targetQuery = generateQuery(editingTestCase.targetTable, editingTestCase.operation, editFormData);

      updateTestCase(project.id, module.id, editingTestCase.id, {
        name: editFormData.name,
        description: editFormData.description,
        priority: editFormData.priority,
        whereColumn: editFormData.whereColumn,
        whereOperator: editFormData.whereOperator,
        whereValue: editFormData.whereValue,
        joinType: editFormData.joinType,
        joinTable: editFormData.joinTable,
        joinColumn1: editFormData.joinColumn1,
        joinColumn2: editFormData.joinColumn2,
        orderDirection: editFormData.orderDirection,
        sourceQuery: sourceQuery,
        targetQuery: targetQuery
      });
      toast({
        title: "Updated",
        description: `Test case "${editFormData.name}" updated successfully`,
      });
      setEditingTestCase(null);
      setEditFormData({
        name: "",
        description: "",
        priority: "Medium",
        whereColumn: "",
        whereOperator: "=",
        whereValue: "",
        joinType: "INNER",
        joinTable: "",
        joinColumn1: "",
        joinColumn2: "",
        orderDirection: "ASC"
      });
      setShowEditDialog(false);
    }
  };

  const handleDeleteTestCase = (testCaseId: string, testCaseName: string) => {
    if (window.confirm(`Are you sure you want to delete the test case "${testCaseName}"? This action cannot be undone.`)) {
      deleteTestCase(project.id, module.id, testCaseId);
      toast({
        title: "Deleted",
        description: `Test case "${testCaseName}" deleted successfully`,
      });
    }
  };

  const handleCleanupDatabase = () => {
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="space-y-6">
          {/* Breadcrumb and Home Button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/development")}>
                Automation Development
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate("/projects")}>
                Projects
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline" onClick={() => navigate(`/projects/${project.id}`)}>
                {project.name}
              </button>
              <span>/</span>
              <button className="hover:text-blue-600 hover:underline">
                {module.name}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                className="justify-center gap-2 whitespace-nowrap rounded-md font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 h-10 px-4 py-2 flex items-center space-x-2 text-sm bg-blue-500 text-white hover:bg-blue-600"
                onClick={() => navigate("/")}
              >
                <Target className="w-4 h-4" />
                <span className="hidden sm:inline">Home</span>
              </Button>
            </div>
          </div>

          {/* Header Card */}
          <div className="space-y-4">
            <Card className="rounded-lg border text-card-foreground shadow-sm bg-white backdrop-blur-sm border-gray-200">
              <div className="flex flex-col space-y-1.5 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold tracking-tight text-2xl text-gray-900 flex items-center space-x-2">
                      <TestTube className="w-6 h-6 text-blue-600" />
                      <span>Test Cases - {module.name}</span>
                    </h3>
                    <p className="text-gray-600 mt-2">Manage test cases from Automation Development, Development, and Execution phases</p>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50"
                      onClick={handleCleanupDatabase}
                    >
                      <Database className="w-4 h-4 mr-2" />
                      Cleanup Database
                    </Button>
                    <Button
                      className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600"
                      onClick={() => navigate(`/development?projectId=${projectId}&moduleId=${moduleId}&createTestCase=true`)}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus w-4 h-4 mr-2">
                        <path d="M5 12h14"></path>
                        <path d="M12 5v14"></path>
                      </svg>
                      Create Test Case
                    </Button>
                  </div>
                </div>
              </div>
            </Card>

            {/* Database Info */}
            <Card className="rounded-lg border text-card-foreground shadow-sm bg-blue-500/10 backdrop-blur-sm border-blue-500/20">
              <div className="p-4">
                <div className="flex items-center space-x-2 text-blue-600">
                  <Database className="w-4 h-4" />
                  <span className="text-sm">
                    Database: {sourceConnection?.database || 'Not Connected'} | Server: {sourceConnection?.host || 'Not Connected'}
                  </span>
                </div>
              </div>
            </Card>

            {/* Test Cases Table or Empty State */}
            {module.testCases.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-200">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 min-w-[200px]">Test Case Name</th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 min-w-[300px]">Description</th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 w-40">Test Case ID</th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 w-24">Priority</th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 w-24">Status</th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 w-32">Created Date</th>
                      <th className="border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700 w-40">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {module.testCases.map((testCase) => (
                      <tr key={testCase.id} className="cursor-pointer transition-all duration-200 hover:bg-gray-50">
                        <td className="border border-gray-200 px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-gray-900">{testCase.name}</span>
                          </div>
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <p className="text-gray-600 text-sm">{testCase.description}</p>
                          {testCase.lastMigrationTimestamp && (
                            <div className="mt-2 text-xs text-gray-500">
                              <p>Last ETL: {new Date(testCase.lastMigrationTimestamp).toLocaleString()}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs text-muted-foreground">
                                  Preview rows: {testCase.lastMigrationPreview?.length ?? 0} • Snapshot rows: {testCase.lastMigrationTargetSnapshot?.length ?? 0}
                                </span>
                                <Button
                                  variant="ghost"
                                  className="text-blue-600 hover:text-blue-800 p-0"
                                  size="sm"
                                  onClick={() => navigate(`/migration?testCaseId=${testCase.id}`)}
                                >
                                  Review ETL
                                </Button>
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <span className="font-mono text-xs text-blue-900 bg-blue-50 px-2 py-1 rounded">{testCase.testCaseId}</span>
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent hover:bg-primary/80 ${
                            testCase.priority === 'High' ? 'bg-red-500/20 text-red-600' :
                            testCase.priority === 'Medium' ? 'bg-yellow-500/20 text-yellow-600' :
                            'bg-green-500/20 text-green-600'
                          }`}>
                            {testCase.priority}
                          </div>
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent hover:bg-secondary/80 ${
                            testCase.status === 'Active' ? 'bg-green-500/20 text-green-600' : 'bg-red-500/20 text-red-600'
                          }`}>
                            {testCase.status}
                          </div>
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <span className="text-xs text-gray-600">{testCase.createdAt}</span>
                        </td>
                        <td className="border border-gray-200 px-4 py-3">
                          <div className="flex items-center justify-center space-x-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="hover:bg-accent rounded-md text-blue-600 hover:text-blue-800 h-8 w-8 p-0"
                              title="Execute Test Case"
                              onClick={() => navigate(`/test-lab-operations?from=testcases&projectId=${projectId}&moduleId=${moduleId}`)}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="hover:bg-accent rounded-md text-green-600 hover:text-green-800 h-8 w-8 p-0"
                              title="Edit Test Case"
                              onClick={() => handleEditTestCase(testCase)}
                            >
                              <PenLine className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="hover:bg-accent rounded-md text-red-600 hover:text-red-800 h-8 w-8 p-0"
                              title="Delete Test Case"
                              onClick={() => handleDeleteTestCase(testCase.id, testCase.name)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <TestTube className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-700 mb-2">No Test Cases</h3>
                <p className="text-gray-500 mb-4">No test cases are available for this module.</p>
              </div>
            )}

            {/* Back Button */}
            <div className="flex justify-between items-center">
              <Button
                variant="outline"
                className="border-gray-200 text-gray-600"
                onClick={() => navigate(`/projects/${project.id}`)}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-left w-4 h-4 mr-2">
                  <path d="m12 19-7-7 7-7"></path>
                  <path d="M19 12H5"></path>
                </svg>
                Back to Modules
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Test Case Dialog */}
      {editingTestCase && (
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Test Case</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 max-h-96 overflow-y-auto">
              {/* Basic Information */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">Basic Information</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Test Case Name</label>
                    <Input
                      placeholder="Enter test case name"
                      value={editFormData.name}
                      onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Priority</label>
                    <Select
                      value={editFormData.priority}
                      onValueChange={(value: "Low" | "Medium" | "High") => setEditFormData({ ...editFormData, priority: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Low">Low</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <Textarea
                    placeholder="Enter description"
                    value={editFormData.description}
                    onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                    rows={2}
                  />
                </div>
              </div>

              {/* WHERE Configuration */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">WHERE Configuration</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Column</label>
                    <Input
                      placeholder="Column name"
                      value={editFormData.whereColumn}
                      onChange={(e) => setEditFormData({ ...editFormData, whereColumn: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Operator</label>
                    <Select
                      value={editFormData.whereOperator}
                      onValueChange={(value: "=" | "<" | ">" | "LIKE" | "IN") => setEditFormData({ ...editFormData, whereOperator: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="=">=</SelectItem>
                        <SelectItem value="<">{`<`}</SelectItem>
                        <SelectItem value=">">{`>`}</SelectItem>
                        <SelectItem value="LIKE">LIKE</SelectItem>
                        <SelectItem value="IN">IN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Value</label>
                    <Input
                      placeholder={editFormData.whereOperator === 'IN' ? "val1,val2,val3" : "Enter value"}
                      value={editFormData.whereValue}
                      onChange={(e) => setEditFormData({ ...editFormData, whereValue: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* JOIN Configuration */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">JOIN Configuration</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Join Type</label>
                    <Select
                      value={editFormData.joinType}
                      onValueChange={(value: "INNER" | "LEFT") => setEditFormData({ ...editFormData, joinType: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INNER">INNER JOIN</SelectItem>
                        <SelectItem value="LEFT">LEFT JOIN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Join Table</label>
                    <Input
                      placeholder="Table to join"
                      value={editFormData.joinTable}
                      onChange={(e) => setEditFormData({ ...editFormData, joinTable: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Source Column</label>
                    <Input
                      placeholder="Source table column"
                      value={editFormData.joinColumn1}
                      onChange={(e) => setEditFormData({ ...editFormData, joinColumn1: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Column</label>
                    <Input
                      placeholder="Join table column"
                      value={editFormData.joinColumn2}
                      onChange={(e) => setEditFormData({ ...editFormData, joinColumn2: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* ORDER BY Configuration */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-gray-900">ORDER BY Configuration</h4>
                <div>
                  <label className="block text-sm font-medium mb-2">Sort Direction</label>
                  <Select
                    value={editFormData.orderDirection}
                    onValueChange={(value: "ASC" | "DESC") => setEditFormData({ ...editFormData, orderDirection: value })}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ASC">ASC</SelectItem>
                      <SelectItem value="DESC">DESC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateTestCase} disabled={!editFormData.name.trim()}>
                  Update Test Case
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default TestCases;
