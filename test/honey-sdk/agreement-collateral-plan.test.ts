import { describe, expect, it } from 'vitest';
import { agreementCollateralPlan } from '../../src/agreement-collateral-plan.js';
const plan = (unlocked: bigint, locked: bigint, managerAllowance: bigint, tokenAllowance: bigint) => agreementCollateralPlan({required:10n,unlocked,locked,managerAllowance,tokenAllowance});
describe('Agreement collateral shortfalls', () => {
  it('plans the exact fresh-wallet amounts', () => expect(plan(0n,0n,0n,0n)).toEqual({stake:10n,manager:10n,managerAction:'allowManager',clearApproval:false,approve:10n}));
  it('uses available stake and increases only the missing lock allowance', () => expect(plan(4n,3n,8n,1n)).toEqual({stake:6n,manager:5n,managerAction:'increaseLockAllowance',clearApproval:true,approve:6n}));
  it('skips steps already satisfied', () => expect(plan(10n,3n,13n,0n)).toEqual({stake:0n,manager:0n,managerAction:null,clearApproval:false,approve:0n}));
  it('rejects inconsistent balances', () => expect(() => plan(1n,3n,2n,0n)).toThrow('Invalid Agreement collateral balances.'));
});
