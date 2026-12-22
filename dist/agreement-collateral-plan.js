/** Deterministic shortfalls for an Agreement-managed action at one chain block. */
export function agreementCollateralPlan(input) {
    const { required, unlocked, locked, managerAllowance, tokenAllowance } = input;
    if ([required, unlocked, locked, managerAllowance, tokenAllowance].some(value => typeof value !== 'bigint' || value < 0n) || managerAllowance < locked)
        throw new Error('Invalid Agreement collateral balances.');
    const stake = required > unlocked ? required - unlocked : 0n;
    const manager = locked + required > managerAllowance ? locked + required - managerAllowance : 0n;
    return { stake, manager, managerAction: manager === 0n ? null : managerAllowance === 0n ? 'allowManager' : 'increaseLockAllowance',
        clearApproval: stake > 0n && tokenAllowance > 0n && tokenAllowance < stake,
        approve: stake > 0n && tokenAllowance < stake ? stake : 0n };
}
