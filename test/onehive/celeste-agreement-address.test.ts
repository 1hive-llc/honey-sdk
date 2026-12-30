// response-sdk-331 regression: Agreement builders that read the action must simulate and target the same trusted Agreement address.
import { describe, expect, it } from 'vitest';
import { TOKENS } from '../../src/onehive/addresses.js';
import type { ChainClient, ContractReadRequest, ContractSimulationRequest } from '../../src/onehive/clients/chain.js';
import type { HexAddress, HexData, TxPreview } from '../../src/onehive/schemas.js';
import {
  agreementAddress,
  buildChallengeActionPreview,
  buildCloseActionPreview,
  buildDisputeActionPreview,
  buildSettleActionPreview
} from '../../src/onehive/tools/celeste.js';

const from = '0x1111111111111111111111111111111111111111' as HexAddress;
const disputable = '0x3333333333333333333333333333333333333333' as HexAddress;
const custom = '0x1111000000000000000000000000000000000001' as HexAddress;

function recordingClient(): ChainClient & { reads: string[]; sims: string[]; gas: string[] } {
  const reads: string[] = []; const sims: string[] = []; const gas: string[] = [];
  return {
    reads, sims, gas, chainId: 100, rpcUrl: 'mock://gnosis',
    async getChainId() { return 100; },
    async getBytecode() { return '0x60016000' as HexData; },
    async readContract<T = unknown>(request: ContractReadRequest): Promise<T> {
      reads.push(request.address.toLowerCase());
      const f = request.functionName;
      if (f === 'getAction') return [disputable, 212n, 7n, 3n, from, false, '0x1234', 9n, true] as T;
      if (['canChallenge', 'canClose', 'canSettle', 'canDispute'].includes(f)) return true as T;
      if (f === 'canClaimSettlement') return false as T;
      if (f === 'getChallenge') return [1n, '0x4444444444444444444444444444444444444444', 999n, '0xabcd', 5n, 0, false, true, 77n, 0n] as T;
      if (f === 'getChallengeArbitratorFees') return [TOKENS.HNY, 10n, TOKENS.HNY, 20n] as T;
      if (f === 'getCollateralRequirement') return [TOKENS.HNY, 86400n, 100n, 25n] as T;
      throw new Error(`Unexpected read ${f}`);
    },
    async simulateContract(request: ContractSimulationRequest) { sims.push(request.address.toLowerCase()); return { status: 'success' as const, gasEstimate: 123456n }; },
    async estimateGas(tx: Pick<TxPreview, 'to' | 'data' | 'value' | 'from'>) { gas.push(tx.to.toLowerCase()); return 123456n; }
  };
}

const builders = {
  challenge: (deps: { client: ChainClient; agreement?: HexAddress }) => buildChallengeActionPreview({ actionId: 1, settlementOfferHny: '0.000000000000000001', finishedEvidence: false, context: 'ipfs://evidence', from }, deps),
  settle: (deps: { client: ChainClient; agreement?: HexAddress }) => buildSettleActionPreview({ actionId: 1, from }, deps),
  dispute: (deps: { client: ChainClient; agreement?: HexAddress }) => buildDisputeActionPreview({ actionId: 1, submitterFinishedEvidence: false, from }, deps),
  close: (deps: { client: ChainClient; agreement?: HexAddress }) => buildCloseActionPreview({ actionId: 1, from }, deps)
};

describe('Agreement builders keep the trusted Agreement address', () => {
  for (const [name, build] of Object.entries(builders)) {
    it(`${name}: custom address is used for reads, simulation and tx.to, never the default`, async () => {
      const client = recordingClient();
      const result = await build({ client, agreement: custom });
      expect(result.ok, JSON.stringify(result.error)).toBe(true);
      expect(client.reads.length).toBeGreaterThan(0);
      expect(new Set(client.reads)).toEqual(new Set([custom.toLowerCase()]));
      expect(client.sims).toEqual([custom.toLowerCase()]);
      expect(client.gas.every((to) => to === custom.toLowerCase())).toBe(true);
      expect(result.data?.to.toLowerCase()).toBe(custom.toLowerCase());
      expect([...client.reads, ...client.sims, ...client.gas]).not.toContain(agreementAddress().toLowerCase());
    });
    it(`${name}: omitted address still resolves to the default for reads, simulation and tx.to`, async () => {
      const client = recordingClient();
      const result = await build({ client });
      const def = agreementAddress().toLowerCase();
      expect(def).not.toBe(custom.toLowerCase());
      expect(result.ok, JSON.stringify(result.error)).toBe(true);
      expect(new Set(client.reads)).toEqual(new Set([def]));
      expect(client.sims).toEqual([def]);
      expect(result.data?.to.toLowerCase()).toBe(def);
    });
  }
});
