export interface DatabaseCredentials {
  type: 'postgresql' | 'sqlserver';
  host: string;
  port: string;
  database: string;
  username: string;
  password: string;
}

export interface MigrationResult {
  success: boolean;
  message: string;
  sourceTable: string;
  targetTable: string;
  sourceRows: number;
  rowsMigrated: number;
  columnMappings: number;
  transformations: number;
  migratedData: Record<string, any>[];
  historyId?: string;
}

export interface MigrationHistoryItem {
  id: string;
  timestamp: string;
  sourceTable: string;
  targetTable: string;
  sourceRows: number;
  rowsMigrated: number;
  columnMappings: number;
  transformations: number;
  status: 'success' | 'error' | 'no_data';
  message: string;
  preview: Record<string, any>[];
}

export class DatabaseService {
  private connectedCredentials: DatabaseCredentials | null = null;
  private readonly API_BASE_URL = '/api';

  private async parseJsonResponse(response: Response): Promise<any> {
    const raw = await response.text();
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async connect(credentials: DatabaseCredentials): Promise<boolean> {
    // Basic validation - ensure all fields are provided
    if (!credentials.host || !credentials.port || !credentials.database ||
        !credentials.username || !credentials.password) {
      throw new Error('All connection fields are required');
    }

    // Validate credentials format
    const isValidFormat = this.validateCredentialsFormat(credentials);
    if (!isValidFormat) {
      throw new Error('Invalid connection credentials format');
    }

    try {
      // Make API call to test database connection
      const response = await fetch(`${this.API_BASE_URL}/test-connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      const result = await this.parseJsonResponse(response);

      if (!response.ok) {
        const errorMessage =
          result?.error ||
          result?.message ||
          `Connection API request failed (${response.status} ${response.statusText})`;
        throw new Error(errorMessage);
      }

      if (!result?.success) {
        throw new Error(result.error || 'Connection failed');
      }

      // Store the connected credentials
      this.connectedCredentials = credentials;

      console.log(`Successfully connected to ${credentials.type} database: ${credentials.database} at ${credentials.host}:${credentials.port}`);
      return true;

    } catch (error) {
      console.error('Database connection error:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to connect to database API');
    }
  }

  private validateCredentialsFormat(credentials: DatabaseCredentials): boolean {
    // Basic format validation
    const hostRegex = /^[\w.-]+$/;
    const portRegex = /^\d{1,5}$/;
    const dbRegex = /^[\w_-]+$/;
    const userRegex = /^[\w_-]+$/;

    return (
      hostRegex.test(credentials.host) &&
      portRegex.test(credentials.port) &&
      parseInt(credentials.port) > 0 && parseInt(credentials.port) <= 65535 &&
      dbRegex.test(credentials.database) &&
      userRegex.test(credentials.username) &&
      credentials.password.length > 0
    );
  }

  async disconnect(): Promise<void> {
    // Simulate disconnect delay
    await new Promise(resolve => setTimeout(resolve, 200));
    this.connectedCredentials = null;
  }

  async testConnection(): Promise<boolean> {
    if (!this.connectedCredentials) {
      return false;
    }

    // Simulate connection test
    await new Promise(resolve => setTimeout(resolve, 300));
    return true;
  }

  getConnectedCredentials(): DatabaseCredentials | null {
    return this.connectedCredentials;
  }

  async getTables(credentials: DatabaseCredentials): Promise<string[]> {
    try {
      // Make API call to fetch tables from the database
      const response = await fetch(`${this.API_BASE_URL}/get-tables`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch tables');
      }

      return result.tables || [];

    } catch (error) {
      console.error('Error fetching tables:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to fetch tables from database API');
    }
  }

  async getTableData(credentials: DatabaseCredentials, tableName: string, limit: number = 100): Promise<{
    tableName: string;
    columns: { name: string; type: string }[];
    data: any[];
    rowCount: number;
  }> {
    try {
      // Make API call to fetch table data
      const response = await fetch(`${this.API_BASE_URL}/get-table-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...credentials,
          tableName,
          limit
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch table data');
      }

      return result;

    } catch (error) {
      console.error('Error fetching table data:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to fetch table data from database API');
    }
  }

  async executeQuery(credentials: DatabaseCredentials, query: string): Promise<{
    query: string;
    columns: string[];
    data: any[];
    rowCount: number;
    rowsAffected: number;
  }> {
    try {
      // Make API call to execute custom query
      const response = await fetch(`${this.API_BASE_URL}/execute-query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...credentials,
          query
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to execute query');
      }

      return result;

    } catch (error) {
      console.error('Error executing query:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to execute query');
    }
  }

  async getTableSchema(credentials: DatabaseCredentials, tableName: string): Promise<{
    tableName: string;
    columns: { name: string; type: string; nullable: boolean; default: any }[];
  }> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/get-table-schema`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...credentials,
          tableName
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch table schema');
      }

      return result;

    } catch (error) {
      console.error('Error fetching table schema:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to fetch table schema');
    }
  }

  async executeMigration(credentials: DatabaseCredentials, migration: {
    sourceTable: string;
    targetTable: string;
    columnMappings: {
      sourceColumn: string;
      targetColumn: string;
      transform?: {
        type: 'split' | 'concat' | 'uppercase' | 'lowercase' | 'trim' | 'substring' | 'typecast' | 'constant' | 'conditional' | 'sort_asc' | 'sort_desc';
        [key: string]: any;
      };
    }[];
    batchSize?: number;
    clearTarget?: boolean;
  }): Promise<MigrationResult> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/execute-migration`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...credentials,
          ...migration
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Migration failed');
      }

      return result;

    } catch (error) {
      console.error('Migration error:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to execute migration');
    }
  }

  async getMigrationHistory(): Promise<{ history: MigrationHistoryItem[] }> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/migration-history`);
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch migration history');
      }

      return result;
    } catch (error) {
      console.error('Error fetching migration history:', error);

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Network error: Unable to fetch migration history');
    }
  }
}

// Singleton instance
export const databaseService = new DatabaseService();
