declare module '@wasm-zoo/qpdf' {
  export interface QpdfInputFile {
    name: string;
    data: Uint8Array | ArrayBuffer | Blob;
  }

  export interface QpdfOutputFile {
    name: string;
    data: Uint8Array;
  }

  export interface QpdfExecOptions {
    files?: QpdfInputFile[];
    outputs?: string[];
    collectDirs?: string[];
    dirs?: string[];
    timeoutMs?: number;
    onLog?: (event: { stream: 'stdout' | 'stderr'; message: string }) => void;
    onStdout?: (message: string) => void;
    onStderr?: (message: string) => void;
  }

  export interface QpdfExecResult {
    exitCode: number;
    stdout: string;
    stderr: string;
    files: QpdfOutputFile[];
  }

  export interface QpdfRuntime {
    apiVersion: number;
    package: string;
    kind: string;
    tool: string;
    profile: string;
    exec: (args: string[], options?: QpdfExecOptions) => Promise<QpdfExecResult>;
    dispose: () => void;
  }

  export function isSupported(): boolean;
  export function load(options?: {
    coreJsUrl?: string;
    wasmUrl?: string;
    baseUrl?: string;
    profile?: string;
  }): Promise<QpdfRuntime>;
}
