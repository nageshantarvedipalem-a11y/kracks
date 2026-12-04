export interface ApiClientOptions {
    baseUrl: string;
    getToken?: () => string | null | Promise<string | null>;
    credentials?: RequestCredentials;
    fetchImpl?: typeof fetch;
}
export declare class ApiError extends Error {
    status: number;
    details?: unknown;
    constructor(message: string, status: number, details?: unknown);
}
export declare function createApiClient(options: ApiClientOptions): {
    request: <T>(path: string, init?: RequestInit) => Promise<T>;
    get: <T>(path: string) => Promise<T>;
    post: <T>(path: string, body?: unknown) => Promise<T>;
    patch: <T>(path: string, body?: unknown) => Promise<T>;
    del: <T>(path: string) => Promise<T>;
};
export type ApiClient = ReturnType<typeof createApiClient>;
