export type HexAddress = `0x${string}`;
export type HexData = `0x${string}`;
export type ChainId = 100 | 10200 | 31337;
export type OneHiveToolError = {
    code: string;
    message: string;
    retryable: boolean;
    details?: unknown;
};
export type ToolWarning = {
    category: 'runtime' | 'policy' | 'security' | 'operator-guidance' | 'degraded-service';
    severity: 'info' | 'warning' | 'critical';
    message: string;
};
export type OneHiveToolResult<T> = {
    ok: boolean;
    data?: T;
    warnings: string[];
    warningDetails?: ToolWarning[];
    error?: OneHiveToolError;
};
export type PolicyCheck = {
    name: string;
    status: 'pass' | 'fail' | 'warn';
    detail: string;
};
export type TxPreview = {
    chainId: ChainId;
    deployment?: 'production' | 'test-dao' | 'local-fork';
    fundingIntent?: unknown;
    from?: HexAddress;
    to: HexAddress;
    value: string;
    data: HexData;
    decoded: {
        contractName: string;
        method: string;
        args: Record<string, unknown>;
        humanSummary: string;
    };
    simulation: {
        status: 'success' | 'revert' | 'not-run';
        gasEstimate?: string;
        blockNumber?: string;
        blockHash?: HexData;
        revertReason?: string;
    };
    policy: {
        risk: 'low' | 'medium' | 'high' | 'critical';
        requiresConfirmation: true;
        confirmationPhrase?: string;
        checks: PolicyCheck[];
    };
};
export declare function ok<T>(data: T, warnings?: string[]): OneHiveToolResult<T>;
export declare function fail<T = never>(code: string, message: string, details?: unknown, retryable?: boolean): OneHiveToolResult<T>;
export declare function notImplemented<T = never>(feature: string): OneHiveToolResult<T>;
export declare const addressPattern = "^0x[a-fA-F0-9]{40}$";
export declare const uintStringPattern = "^[0-9]+(\\.[0-9]+)?$";
