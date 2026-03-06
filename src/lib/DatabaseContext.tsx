import React, { createContext, useContext, useState, ReactNode } from 'react';
import { DatabaseCredentials } from './database';

export type { DatabaseCredentials };

export interface TestCase {
  id: string;
  name: string;
  description: string;
  testCaseId: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Active' | 'Inactive';
  createdAt: string;
  createdBy: string;
  // Operation data
  operation?: string;
  sourceTable?: string;
  sourceColumns?: string[];
  sourceQuery?: string;
  targetTable?: string;
  targetColumns?: string[];
  targetQuery?: string;
  comparisonType?: string;
  selectedData?: any[];
  testOperations?: string[];
  resultData?: any[];
  generatedQuery?: string;
  queryResults?: any;
  migrationHistoryId?: string;
  lastMigrationTimestamp?: string;
  lastMigrationPreview?: any[];
  lastMigrationTargetSnapshot?: any[];
  // Enhanced WHERE operation fields
  whereColumn?: string;
  whereOperator?: '=' | '<' | '>' | 'LIKE' | 'IN';
  whereValue?: string;
  // Enhanced JOIN operation fields
  joinType?: 'INNER' | 'LEFT';
  joinTable?: string;
  joinColumn1?: string;
  joinColumn2?: string;
  // ORDER BY enhancement
  orderDirection?: 'ASC' | 'DESC';
}

interface TestReport {
  id: string;
  testName: string;
  projectName: string;
  moduleName: string;
  operation: string;
  sqlExecuted: string;
  sourceResult: any;
  targetResult: any;
  status: 'PASS' | 'FAIL';
  executionTimestamp: string;
  errorLog?: string;
  testCaseId?: string;
}

interface Module {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  createdBy: string;
  status: 'Active' | 'Inactive';
  testCases: TestCase[];
}

interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  createdBy: string;
  status: 'Active' | 'Inactive';
  modules: Module[];
}

interface MigrationSummary {
  id: string;
  timestamp: string;
  sourceTable: string;
  targetTable: string;
  rowsMigrated: number;
  columnMappings: {
    sourceColumn: string;
    targetColumn: string;
    transform?: {
      type: string;
      [key: string]: any;
    };
  }[];
  preview: any[];
  targetSnapshot: any[];
  historyId?: string;
}

interface DatabaseContextType {
  // Project and module
  projects: Project[];
  currentProject: Project | null;
  project: string; // for backward compatibility
  projectDescription: string; // for backward compatibility
  module: string;
  moduleDescription: string;
  sourceConnection: DatabaseCredentials | null;
  targetConnection: DatabaseCredentials | null;
  selectedSourceTables: string[];
  selectedTargetTables: string[];
  sourceOperations: string[];
  targetOperations: string[];
  sourceQueryResults: any[];
  targetQueryResults: any[];
  testLabQueryResults: any[];
  // Test case state
  testDescription: string;
  sourceQuery: string;
  targetQuery: string;
  selectedData: any[];
  testOperations: string[];
  resultData: any[];
  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project | null) => void;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'createdBy' | 'status' | 'modules'>) => void;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addModule: (projectId: string, module: Omit<Module, 'id' | 'createdAt' | 'createdBy' | 'status' | 'testCases'>) => void;
  updateModule: (projectId: string, moduleId: string, updates: Partial<Module>) => void;
  deleteModule: (projectId: string, moduleId: string) => void;
  addTestCase: (projectId: string, moduleId: string, testCase: Omit<TestCase, 'id' | 'testCaseId' | 'createdAt' | 'createdBy' | 'status'>) => TestCase | null;
  updateTestCase: (projectId: string, moduleId: string, testCaseId: string, updates: Partial<TestCase>) => void;
  deleteTestCase: (projectId: string, moduleId: string, testCaseId: string) => void;
  setProject: (project: string) => void; // for backward compatibility
  setProjectDescription: (description: string) => void; // for backward compatibility
  setModule: (module: string) => void;
  setModuleDescription: (description: string) => void;
  setSourceConnection: (credentials: DatabaseCredentials | null) => void;
  setTargetConnection: (credentials: DatabaseCredentials | null) => void;
  setSelectedSourceTables: (tables: string[]) => void;
  setSelectedTargetTables: (tables: string[]) => void;
  setSourceOperations: (operations: string[]) => void;
  setTargetOperations: (operations: string[]) => void;
  setSourceQueryResults: (results: any[]) => void;
  setTargetQueryResults: (results: any[]) => void;
  setTestLabQueryResults: (results: any[]) => void;
  // Test case setters
  setTestDescription: (description: string) => void;
  setSourceQuery: (query: string) => void;
  setTargetQuery: (query: string) => void;
  setSelectedData: (data: any[]) => void;
  setTestOperations: (operations: string[]) => void;
  setResultData: (data: any[]) => void;
  testReports: TestReport[];
  setTestReports: (reports: TestReport[]) => void;
  addTestReport: (report: Omit<TestReport, 'id'>) => void;
  lastMigrationSummary: MigrationSummary | null;
  setLastMigrationSummary: (summary: MigrationSummary | null) => void;
}

export type { MigrationSummary };

const DatabaseContext = createContext<DatabaseContextType | undefined>(undefined);

export const useDatabase = () => {
  const context = useContext(DatabaseContext);
  if (context === undefined) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }
  return context;
};

interface DatabaseProviderProps {
  children: ReactNode;
}

export const DatabaseProvider: React.FC<DatabaseProviderProps> = ({ children }) => {
  // Load initial state from localStorage
  const loadFromStorage = (key: string, defaultValue: any) => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch {
      return defaultValue;
    }
  };

  // Project and module
  const [projects, setProjectsState] = useState<Project[]>(() => {
    const stored = loadFromStorage('dataWeaver_projects', []);
    // Ensure all projects have modules array and all modules have testCases array
    return stored.map((p: any) => ({
      ...p,
      modules: (p.modules || []).map((m: any) => ({ ...m, testCases: m.testCases || [] }))
    }));
  });
  const [currentProject, setCurrentProjectState] = useState<Project | null>(() => loadFromStorage('dataWeaver_currentProject', null));
  const [project, setProjectState] = useState<string>(() => loadFromStorage('dataWeaver_project', ''));
  const [projectDescription, setProjectDescriptionState] = useState<string>(() => loadFromStorage('dataWeaver_projectDescription', ''));
  const [module, setModuleState] = useState<string>(() => loadFromStorage('dataWeaver_module', ''));
  const [moduleDescription, setModuleDescriptionState] = useState<string>(() => loadFromStorage('dataWeaver_moduleDescription', ''));
  const [sourceConnection, setSourceConnectionState] = useState<DatabaseCredentials | null>(() => loadFromStorage('dataWeaver_sourceConnection', null));
  const [targetConnection, setTargetConnectionState] = useState<DatabaseCredentials | null>(() => loadFromStorage('dataWeaver_targetConnection', null));
  const [selectedSourceTables, setSelectedSourceTables] = useState<string[]>([]);
  const [selectedTargetTables, setSelectedTargetTables] = useState<string[]>([]);
  const [sourceOperations, setSourceOperations] = useState<string[]>([]);
  const [targetOperations, setTargetOperations] = useState<string[]>([]);
  const [sourceQueryResults, setSourceQueryResults] = useState<any[]>([]);
  const [targetQueryResults, setTargetQueryResults] = useState<any[]>([]);
  const [testLabQueryResults, setTestLabQueryResults] = useState<any[]>([]);
  // Test case state
  const [testDescription, setTestDescriptionState] = useState<string>(() => loadFromStorage('dataWeaver_testDescription', ''));
  const [sourceQuery, setSourceQuery] = useState<string>('');
  const [targetQuery, setTargetQuery] = useState<string>('');
  const [selectedData, setSelectedData] = useState<any[]>([]);
  const [testOperations, setTestOperations] = useState<string[]>([]);
  const [resultData, setResultData] = useState<any[]>([]);
  // Test reports
  const [testReports, setTestReportsState] = useState<TestReport[]>(() => loadFromStorage('dataWeaver_testReports', []));
  const [lastMigrationSummary, setLastMigrationSummaryState] = useState<MigrationSummary | null>(() => loadFromStorage('dataWeaver_lastMigrationSummary', null));

  const setTestReports = (value: TestReport[]) => {
    setTestReportsState(value);
    localStorage.setItem('dataWeaver_testReports', JSON.stringify(value));
  };

  const addTestReport = (newReport: Omit<TestReport, 'id'>) => {
    const report: TestReport = {
      ...newReport,
      id: Date.now().toString()
    };
    setTestReports([...testReports, report]);
  };

  const setLastMigrationSummary = (value: MigrationSummary | null) => {
    setLastMigrationSummaryState(value);
    if (value) {
      localStorage.setItem('dataWeaver_lastMigrationSummary', JSON.stringify(value));
    } else {
      localStorage.removeItem('dataWeaver_lastMigrationSummary');
    }
  };

  const setTestDescription = (value: string) => {
    setTestDescriptionState(value);
    localStorage.setItem('dataWeaver_testDescription', JSON.stringify(value));
  };

  // Wrapper functions that save to localStorage
  const setProject = (value: string) => {
    setProjectState(value);
    localStorage.setItem('dataWeaver_project', JSON.stringify(value));
  };

  const setProjectDescription = (value: string) => {
    setProjectDescriptionState(value);
    localStorage.setItem('dataWeaver_projectDescription', JSON.stringify(value));
  };

  const setModule = (value: string) => {
    setModuleState(value);
    localStorage.setItem('dataWeaver_module', JSON.stringify(value));
  };

  const setModuleDescription = (value: string) => {
    setModuleDescriptionState(value);
    localStorage.setItem('dataWeaver_moduleDescription', JSON.stringify(value));
  };

  const setSourceConnection = (value: DatabaseCredentials | null) => {
    setSourceConnectionState(value);
    localStorage.setItem('dataWeaver_sourceConnection', JSON.stringify(value));
  };

  const setTargetConnection = (value: DatabaseCredentials | null) => {
    setTargetConnectionState(value);
    localStorage.setItem('dataWeaver_targetConnection', JSON.stringify(value));
  };

  const setProjects = (value: Project[]) => {
    setProjectsState(value);
    localStorage.setItem('dataWeaver_projects', JSON.stringify(value));
  };

  const setCurrentProject = (value: Project | null) => {
    setCurrentProjectState(value);
    localStorage.setItem('dataWeaver_currentProject', JSON.stringify(value));
  };

  const addProject = (newProject: Omit<Project, 'id' | 'createdAt' | 'createdBy' | 'status' | 'modules'>) => {
    const project: Project = {
      ...newProject,
      id: Date.now().toString(),
      createdAt: new Date().toLocaleDateString(),
      createdBy: 'System',
      status: 'Active',
      modules: []
    };
    setProjects([...projects, project]);
  };

  const addModule = (projectId: string, newModule: Omit<Module, 'id' | 'createdAt' | 'createdBy' | 'status' | 'testCases'>) => {
    const module: Module = {
      ...newModule,
      id: Date.now().toString(),
      createdAt: new Date().toLocaleDateString(),
      createdBy: 'System',
      status: 'Active',
      testCases: []
    };
    setProjects(projects.map(p => p.id === projectId ? { ...p, modules: [...p.modules, module] } : p));
  };

  const addTestCase = (projectId: string, moduleId: string, newTestCase: Omit<TestCase, 'id' | 'testCaseId' | 'createdAt' | 'createdBy' | 'status'>) => {
    const project = projects.find(p => p.id === projectId);
    const module = project?.modules.find(m => m.id === moduleId);
    if (project && module) {
      const testCaseId = `${project.name.replace(/\s+/g, '')}_${module.name.replace(/\s+/g, '')}_${newTestCase.name.replace(/\s+/g, '')}_TC${String(module.testCases.length + 1).padStart(3, '0')}`;
      const testCase: TestCase = {
        ...newTestCase,
        id: Date.now().toString(),
        testCaseId,
        createdAt: new Date().toLocaleDateString(),
        createdBy: 'System',
        status: 'Active'
        ,
        migrationHistoryId: newTestCase.migrationHistoryId,
        lastMigrationTimestamp: newTestCase.lastMigrationTimestamp,
        lastMigrationPreview: newTestCase.lastMigrationPreview || [],
        lastMigrationTargetSnapshot: newTestCase.lastMigrationTargetSnapshot || []
      };
      setProjects(projects.map(p => p.id === projectId ? {
        ...p,
        modules: p.modules.map(m => m.id === moduleId ? { ...m, testCases: [...m.testCases, testCase] } : m)
      } : p));
      return testCase;
    }
    return null;
  };

  const updateModule = (projectId: string, moduleId: string, updates: Partial<Module>) => {
    setProjects(projects.map(p => p.id === projectId ? {
      ...p,
      modules: p.modules.map(m => m.id === moduleId ? { ...m, ...updates } : m)
    } : p));
  };

  const deleteModule = (projectId: string, moduleId: string) => {
    setProjects(projects.map(p => p.id === projectId ? {
      ...p,
      modules: p.modules.filter(m => m.id !== moduleId)
    } : p));
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    setProjects(projects.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const deleteProject = (id: string) => {
    setProjects(projects.filter(p => p.id !== id));
  };

  const updateTestCase = (projectId: string, moduleId: string, testCaseId: string, updates: Partial<TestCase>) => {
    setProjects(projects.map(p => p.id === projectId ? {
      ...p,
      modules: p.modules.map(m => m.id === moduleId ? {
        ...m,
        testCases: m.testCases.map(tc => tc.id === testCaseId ? { ...tc, ...updates } : tc)
      } : m)
    } : p));
  };

  const deleteTestCase = (projectId: string, moduleId: string, testCaseId: string) => {
    setProjects(projects.map(p => p.id === projectId ? {
      ...p,
      modules: p.modules.map(m => m.id === moduleId ? {
        ...m,
        testCases: m.testCases.filter(tc => tc.id !== testCaseId)
      } : m)
    } : p));
  };

  return (
    <DatabaseContext.Provider
      value={{
        projects,
        currentProject,
        project,
        projectDescription,
        module,
        moduleDescription,
        sourceConnection,
        targetConnection,
        selectedSourceTables,
        selectedTargetTables,
        sourceOperations,
        targetOperations,
        sourceQueryResults,
        targetQueryResults,
        testLabQueryResults,
        testDescription,
        sourceQuery,
        targetQuery,
        selectedData,
        testOperations,
        resultData,
        setProjects,
        setCurrentProject,
        addProject,
        updateProject,
        deleteProject,
        addModule,
        updateModule,
        deleteModule,
        addTestCase,
        updateTestCase,
        deleteTestCase,
        setProject,
        setProjectDescription,
        setModule,
        setModuleDescription,
        setSourceConnection,
        setTargetConnection,
        setSelectedSourceTables,
        setSelectedTargetTables,
        setSourceOperations,
        setTargetOperations,
        setSourceQueryResults,
        setTargetQueryResults,
        setTestLabQueryResults,
        setTestDescription,
        setSourceQuery,
        setTargetQuery,
        setSelectedData,
        setTestOperations,
        setResultData,
        testReports,
        setTestReports,
        addTestReport,
        lastMigrationSummary,
        setLastMigrationSummary,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
};
