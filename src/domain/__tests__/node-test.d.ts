declare module 'node:test' {
  export function describe(name: string, fn: () => void | Promise<void>): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  function ok(value: unknown, message?: string | Error): asserts value;
  namespace assert {
    function ok(value: unknown, message?: string | Error): asserts value;
    function equal<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
    function deepEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
  }
  export default assert;
}

declare module 'node:readline' {
  export interface Interface {
    on(event: 'line', listener: (input: string) => void): this;
    on(event: 'close', listener: () => void): this;
    close(): void;
  }
  export function createInterface(options: {
    input: unknown;
    output?: unknown;
    crlfDelay?: number;
  }): Interface;
}

declare module 'node:process' {
  const proc: {
    readonly argv: readonly string[];
    readonly stdin: unknown;
    readonly stdout: {
      write(chunk: string): boolean;
    };
    readonly stderr: {
      write(chunk: string): boolean;
    };
    readonly execPath: string;
    cwd(): string;
  };
  export default proc;
}

declare module 'node:url' {
  export function pathToFileURL(path: string): { readonly href: string };
}

declare module 'node:child_process' {
  export interface ChildProcessWithoutNullStreams {
    readonly stdin: {
      write(chunk: string): boolean;
      end(): void;
    };
    readonly stdout: {
      setEncoding(encoding: string): void;
      on(event: 'data', listener: (chunk: string) => void): void;
    };
    readonly stderr: {
      setEncoding(encoding: string): void;
      on(event: 'data', listener: (chunk: string) => void): void;
    };
    on(event: 'close', listener: (code: number | null) => void): void;
    on(event: 'error', listener: (err: Error) => void): void;
    kill(): boolean;
  }
  export function spawn(
    command: string,
    args: readonly string[],
    options?: { readonly cwd?: string; readonly stdio?: readonly ['pipe', 'pipe', 'pipe'] },
  ): ChildProcessWithoutNullStreams;
}
