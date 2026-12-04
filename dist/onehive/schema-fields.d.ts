export declare const chainIdSchema: {
    readonly enum: readonly [100, 10200, 31337];
};
export declare const addressSchema: {
    readonly type: "string";
    readonly pattern: "^0x[a-fA-F0-9]{40}$";
};
export declare const fromSchema: {
    readonly type: "string";
    readonly pattern: "^0x[a-fA-F0-9]{40}$";
};
export declare const uintIdSchema: {
    readonly oneOf: readonly [{
        readonly type: "string";
    }, {
        readonly type: "number";
    }];
};
export declare const amountStringSchema: {
    readonly type: "string";
    readonly pattern: "^\\d+(\\.\\d+)?$";
};
export declare const hexBytesSchema: {
    readonly type: "string";
    readonly pattern: "^0x[a-fA-F0-9]*$";
};
export declare const bytes32Schema: {
    readonly type: "string";
    readonly pattern: "^0x[a-fA-F0-9]{64}$";
};
export declare function commonTxFields(): {
    readonly from: {
        readonly type: "string";
        readonly pattern: "^0x[a-fA-F0-9]{40}$";
    };
    readonly chainId: {
        readonly enum: readonly [100, 10200, 31337];
    };
};
