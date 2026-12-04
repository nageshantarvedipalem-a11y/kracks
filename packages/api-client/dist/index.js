"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.createApiClient = createApiClient;
class ApiError extends Error {
    status;
    details;
    constructor(message, status, details) {
        super(message);
        this.status = status;
        this.details = details;
    }
}
exports.ApiError = ApiError;
function createApiClient(options) {
    const fetchImpl = options.fetchImpl ?? fetch;
    async function request(path, init = {}) {
        const headers = new Headers(init.headers);
        if (init.body && !headers.has("content-type")) {
            headers.set("content-type", "application/json");
        }
        const token = options.getToken ? await options.getToken() : null;
        if (token)
            headers.set("authorization", `Bearer ${token}`);
        const response = await fetchImpl(`${options.baseUrl}${path}`, {
            ...init,
            headers,
            credentials: options.credentials,
        });
        if (!response.ok) {
            const body = (await response.json().catch(() => null));
            throw new ApiError(body?.error?.message || response.statusText, response.status, body?.error?.details);
        }
        if (response.status === 204)
            return undefined;
        return (await response.json());
    }
    return {
        request,
        get: (path) => request(path),
        post: (path, body) => request(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
        patch: (path, body) => request(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) }),
        del: (path) => request(path, { method: "DELETE" }),
    };
}
//# sourceMappingURL=index.js.map