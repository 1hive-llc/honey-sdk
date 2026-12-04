/** Deterministic shortfalls for an Agreement-managed action at one chain block. */
export declare function agreementCollateralPlan(input: {
    required: bigint;
    unlocked: bigint;
    locked: bigint;
    managerAllowance: bigint;
    tokenAllowance: bigint;
}): {
    stake: bigint;
    manager: bigint;
    managerAction: "allowManager" | "increaseLockAllowance" | null;
    clearApproval: boolean;
    approve: bigint;
};
