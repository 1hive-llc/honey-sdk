export declare function formatAmount(value: unknown, token: {
    symbol: string;
    decimals: number;
} | null | undefined): {
    text: string;
    title: string;
};
