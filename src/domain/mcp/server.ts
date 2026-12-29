/**
 * FieldTwin Deterministic MCP Server (Zero-Dependency Stdio JSON-RPC 2.0)
 *
 * Exposes the 4 deterministic tools from MCP_TOOL_MANIFEST / MCP_TOOL_HANDLERS over
 * newline-delimited JSON-RPC 2.0 on stdin/stdout (standard MCP stdio transport).
 *
 * Run via:
 *   npm run mcp:server
 *   node src/domain/mcp/server.ts
 */

import * as readline from 'node:readline';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import {
  MCP_TOOL_HANDLERS,
  MCP_TOOL_MANIFEST,
  type McpToolDefinition,
} from './tools.ts';

interface JsonRpcRequest {
  readonly jsonrpc?: string;
  readonly id?: string | number | null;
  readonly method?: string;
  readonly params?: Record<string, unknown>;
}

interface JsonRpcSuccessResponse {
  readonly jsonrpc: '2.0';
  readonly id: string | number | null;
  readonly result: unknown;
}

interface JsonRpcErrorResponse {
  readonly jsonrpc: '2.0';
  readonly id: string | number | null;
  readonly error: {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
  };
}

type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

const SERVER_INFO = {
  name: 'fieldtwin-deterministic-mcp',
  version: '1.0.0',
} as const;

const DEFAULT_PROTOCOL_VERSION = '2024-11-05';

const MANIFEST_BY_NAME = new Map<string, McpToolDefinition>(
  MCP_TOOL_MANIFEST.map((def) => [def.name, def]),
);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function makeError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcErrorResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: data !== undefined ? { code, message, data } : { code, message },
  };
}

function validateRequiredArgs(
  def: McpToolDefinition,
  args: Record<string, unknown>,
): string[] {
  const required = def.input_schema.required;
  if (!Array.isArray(required)) return [];
  const missing: string[] = [];
  for (const key of required) {
    if (typeof key === 'string' && !(key in args)) {
      missing.push(key);
    }
  }
  return missing;
}

export function handleJsonRpcMessage(raw: unknown): JsonRpcResponse | null {
  if (!isPlainObject(raw)) {
    return makeError(null, -32600, 'Invalid Request: payload must be a JSON object.');
  }

  const req = raw as JsonRpcRequest;
  const hasId = 'id' in req && req.id !== undefined;
  const id: string | number | null = hasId ? (req.id ?? null) : null;

  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return makeError(id, -32600, 'Invalid Request: expected jsonrpc="2.0" and string method.');
  }

  // Notifications (no id) such as notifications/initialized receive no response
  if (!hasId || req.method === 'notifications/initialized') {
    return null;
  }

  if (req.method === 'initialize') {
    const requestedVersion =
      isPlainObject(req.params) && typeof req.params.protocolVersion === 'string'
        ? req.params.protocolVersion
        : DEFAULT_PROTOCOL_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: {},
        },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (req.method === 'ping') {
    return {
      jsonrpc: '2.0',
      id,
      result: {},
    };
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOL_MANIFEST.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.input_schema,
          annotations: {
            readOnlyHint: tool.read_only,
            requiresHumanSignoff: tool.requires_human_signoff,
          },
        })),
      },
    };
  }

  if (req.method === 'tools/call') {
    if (!isPlainObject(req.params)) {
      return makeError(id, -32602, 'Invalid params: tools/call requires a params object.');
    }

    const toolName = req.params.name;
    if (typeof toolName !== 'string' || !toolName.trim()) {
      return makeError(id, -32602, 'Invalid params: tools/call requires a non-empty tool name.');
    }

    const def = MANIFEST_BY_NAME.get(toolName);
    if (!def) {
      return makeError(id, -32602, `Unknown tool: ${toolName}`);
    }

    const rawArgs = req.params.arguments;
    if (!isPlainObject(rawArgs)) {
      return makeError(
        id,
        -32602,
        `Invalid params: arguments for tool '${toolName}' must be a JSON object.`,
      );
    }

    const missing = validateRequiredArgs(def, rawArgs);
    if (missing.length > 0) {
      return makeError(
        id,
        -32602,
        `Invalid params: missing required argument(s) for '${toolName}': ${missing.join(', ')}.`,
      );
    }

    try {
      const handler = MCP_TOOL_HANDLERS[def.name] as (input: unknown) => unknown;
      const output = handler(rawArgs);
      const isError = isPlainObject(output) && output.ok === false;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(output),
            },
          ],
          structuredContent: output,
          isError,
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return makeError(id, -32602, `Tool execution failed for '${toolName}': ${message}`);
    }
  }

  return makeError(id, -32601, `Method not found: ${req.method}`);
}

export function startStdioServer(): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      const errResp = makeError(null, -32700, 'Parse error: invalid JSON payload.');
      process.stdout.write(`${JSON.stringify(errResp)}\n`);
      return;
    }

    const response = handleJsonRpcMessage(parsed);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });
}

const entryHref = process.argv[1] ? pathToFileURL(process.argv[1]).href : null;
if (entryHref === import.meta.url) {
  startStdioServer();
}
