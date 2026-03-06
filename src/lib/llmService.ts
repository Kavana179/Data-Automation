/**
 * LLM Service for AI-powered data transformations
 * Uses Google Gemini API (free tier: gemini-1.5-flash)
 */

const API_BASE_URL = '/api';

export interface TransformRequest {
  prompt: string;
  schema: {
    tableName: string;
    columns: { name: string; type: string }[];
  };
}

export interface TransformResponse {
  success: boolean;
  code: string;
  description?: string;
  error?: string;
}

export interface ValidationRequest {
  code: string;
  schema: {
    columns: { name: string; type: string }[];
  };
}

export interface ValidationResponse {
  valid: boolean;
  columnsUsed: string[];
  columnsCreated: string[];
  errors?: string[];
}

export class LLMService {
  private apiKey: string = '';

  setApiKey(key: string) {
    this.apiKey = key;
  }

  /**
   * Generate transformation code from natural language prompt
   */
  async generateTransform(request: TransformRequest): Promise<TransformResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/generate-transform`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey: this.apiKey,
          ...request,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        return {
          success: false,
          code: '',
          error: result.error || 'Failed to generate transformation',
        };
      }

      return {
        success: true,
        code: result.code,
        description: result.description,
      };
    } catch (error) {
      console.error('LLM transform error:', error);
      return {
        success: false,
        code: '',
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Validate generated code against schema
   */
  async validateCode(request: ValidationRequest): Promise<ValidationResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/validate-transform`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey: this.apiKey,
          ...request,
        }),
      });

      return await response.json();
    } catch (error) {
      console.error('Validation error:', error);
      return {
        valid: false,
        columnsUsed: [],
        columnsCreated: [],
        errors: [error instanceof Error ? error.message : 'Validation failed'],
      };
    }
  }

  /**
   * Test transformation on sample data
   */
  async testTransform(
    code: string,
    sampleData: Record<string, any>[]
  ): Promise<{ success: boolean; results?: Record<string, any>[]; error?: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/test-transform`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey: this.apiKey,
          code,
          sampleData,
        }),
      });

      return await response.json();
    } catch (error) {
      console.error('Test transform error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Test failed',
      };
    }
  }

  /**
   * Get available LLM models
   */
  getAvailableModels(): { id: string; name: string; type: string }[] {
    return [
      { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', type: 'google' },
      { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', type: 'google' },
      { id: 'gpt-4', name: 'GPT-4', type: 'openai' },
      { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', type: 'openai' },
    ];
  }
}

// Singleton instance
export const llmService = new LLMService();
