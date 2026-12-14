/** Shared portable-project budget; HTTP requests include their JSON-RPC wrapper. */
export const PROJECT_BYTES=2_000_000;
export function projectByteLength(value:unknown){return new TextEncoder().encode(JSON.stringify(value)).length;}
export function assertProjectSize(value:unknown){if(projectByteLength(value)>PROJECT_BYTES)throw Error('Project exceeds the 2 MB portable-project size limit.');}
