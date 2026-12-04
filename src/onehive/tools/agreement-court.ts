import { isAddress, zeroAddress } from 'viem';
import { AgreementLinkError, readAgreementAtBlock } from '../../agreement.js';
const sameAddress = (a: HexAddress, b?: HexAddress) => a.toLowerCase() === b?.toLowerCase();
import { CELESTE } from '../addresses.js';
import { requireChainClient, type ChainClient } from '../clients/chain.js';
import { addressSchema, chainIdSchema } from '../schema-fields.js';
import { fail, ok, type ChainId, type HexAddress } from '../schemas.js';
import { agreementAddress } from './celeste.js';
import { decisionVotingAddress } from './decision.js';
import { convictionVotingAddress } from './governance.js';

export type AgreementCourtInput = {
  chainId?: ChainId;
  agreement?: HexAddress;
  proposalId?: string;
  voteId?: string;
  adapter?: HexAddress;
};

const idSchema = { type: 'string', pattern: '^\\d{1,78}$' };
const properties = { chainId: chainIdSchema, agreement: addressSchema, adapter: addressSchema, proposalId: idSchema, voteId: idSchema };

export async function readAgreementCourtStatus(input: AgreementCourtInput, suppliedClient?: ChainClient, apps: { conviction?: HexAddress; decision?: HexAddress } = {}) {
  if (Object.keys(input).some(key => !Object.hasOwn(properties, key))) {
    return fail('invalid_arguments', 'Unknown Agreement dispute status argument. Select an action with proposalId or voteId.');
  }
  const chainId = input.chainId === undefined ? 100 : input.chainId;
  const agreement = input.agreement === undefined ? agreementAddress() : input.agreement;
  const legacyCourt = chainId === 100 ? CELESTE.COURT : undefined;
  const selected = input.proposalId === undefined ? input.voteId : input.proposalId;
  if (!chainIdSchema.enum.includes(chainId)) return fail('invalid_court_configuration', 'Use chain 100, 10200 or 31337.');
  for (const address of [agreement, input.adapter]) {
    if (address !== undefined && (typeof address !== 'string' || !isAddress(address) || sameAddress(address, zeroAddress))) {
      return fail('invalid_court_configuration', 'Agreement and adapter addresses must be valid and nonzero.');
    }
  }
  if (input.adapter && sameAddress(input.adapter, legacyCourt)) {
    return fail('invalid_court_configuration', 'The specified Kleros adapter matches the Gnosis legacy Celeste system.');
  }
  if ((input.proposalId !== undefined && input.voteId !== undefined) || (selected !== undefined &&
    (typeof selected !== 'string' || !/^\d{1,78}$/.test(selected) || BigInt(selected) >= 2n ** 256n))) {
    return fail('invalid_action_selector', 'Select one Conviction proposal or Decision vote with an unsigned uint256 decimal ID.');
  }

  try {
    const client = requireChainClient(suppliedClient);
    const activeChain = await client.getChainId();
    if (activeChain !== chainId) return fail('wrong_chain', `RPC chain ${activeChain} differs from requested chain ${chainId}.`);
    if (!client.getBlockNumber) return fail('block_unavailable', 'The RPC client must support block-number reads.');
    const result = await readAgreementAtBlock(client as ChainClient & { getBlockNumber(): Promise<bigint> }, input, chainId, agreement, legacyCourt, selected, { conviction: convictionVotingAddress(apps.conviction), decision: decisionVotingAddress(apps.decision) });
    return ok(result.data, result.warnings);
  } catch (error) {
    if (error instanceof AgreementLinkError) return fail('agreement_link_mismatch', error.message);
    return fail('agreement_court_read_failed', 'Unable to read the selected app or Agreement record at the requested chain and block.', undefined, true);
  }
}
