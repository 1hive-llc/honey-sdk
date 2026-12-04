import { describe, expect, it } from 'vitest';
import { LOCAL_FORK_SOURCE, REVIEWED_FORK_SOURCES, incompleteDeployments, validateDeployment, verifyDeployment, type Deployment, type DeploymentReader } from '../../src/deployments.js';
import type { Address, Hex } from 'viem';
const address = (n: string) => `0x${n.repeat(40)}` as Address;
const hash = (n: string) => `0x${n.repeat(64)}` as Hex;
const deployment: Deployment = { label: 'local-fork', chainId: 31337, checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: hash('1') }, sourceCheckpoint: LOCAL_FORK_SOURCE, contracts: { DecisionVoting: { address: address('2'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } } }, agreementArbitrators: [address('6')], collateralSpender: address('2') };
const reader: DeploymentReader = { async getChainId() { return 31337; }, async getBlockHash(block) { return block === LOCAL_FORK_SOURCE.blockNumber ? LOCAL_FORK_SOURCE.blockHash : hash('1'); }, async getProxyKernel() { return address('3'); }, async getProxyAppId() { return hash('4'); }, async getApp() { return address('5'); }, async getUupsImplementation() { return address('5'); } };
describe('deployment binding', () => {
  it('refuses incomplete production and test DAO entries', () => {
    for (const value of Object.values(incompleteDeployments)) expect(() => validateDeployment(value)).toThrow('incomplete');
  });
  it('accepts only reviewed source block and hash pairs', () => {
    for (const sourceCheckpoint of REVIEWED_FORK_SOURCES) {
      expect(() => validateDeployment({ ...deployment, sourceCheckpoint, checkpoint: { blockNumber: sourceCheckpoint.blockNumber + 1n, blockHash: hash('1') } })).not.toThrow();
    }
    const sourceCheckpoint = { blockNumber: 49504317n, blockHash: hash('9') };
    expect(() => validateDeployment({ ...deployment, sourceCheckpoint, checkpoint: { blockNumber: 49504318n, blockHash: hash('1') } })).toThrow(`Unreviewed fork source pin 49504317 ${hash('9')}. Expected a reviewed { blockNumber, blockHash } pair.`);
    expect(() => validateDeployment({ ...deployment, sourceCheckpoint: { ...LOCAL_FORK_SOURCE, blockHash: hash('9') } })).toThrow('Unreviewed fork source pin');
  });
  it('verifies each reviewed source hash at its own block', async () => {
    for (const sourceCheckpoint of REVIEWED_FORK_SOURCES) {
      const checkpoint = { blockNumber: sourceCheckpoint.blockNumber + 1n, blockHash: hash('1') };
      const local = { ...deployment, sourceCheckpoint, checkpoint };
      const requested: bigint[] = [];
      const sourceReader = { ...reader, async getBlockHash(block: bigint) { requested.push(block); return block === sourceCheckpoint.blockNumber ? sourceCheckpoint.blockHash : checkpoint.blockHash; } };
      await expect(verifyDeployment(local, address('2'), checkpoint.blockNumber + 1n, sourceReader)).resolves.toBe('DecisionVoting');
      expect(requested).toContain(sourceCheckpoint.blockNumber);
      await expect(verifyDeployment(local, address('2'), checkpoint.blockNumber + 1n, { ...sourceReader, async getBlockHash(block: bigint) { return block === sourceCheckpoint.blockNumber ? hash('9') : checkpoint.blockHash; } })).rejects.toThrow('source checkpoint hash mismatch');
    }
  });
  it('checks checkpoint, target and implementation', async () => {
    await expect(verifyDeployment(deployment, address('2'), LOCAL_FORK_SOURCE.blockNumber + 2n, reader)).resolves.toBe('DecisionVoting');
    await expect(verifyDeployment(deployment, address('2'), LOCAL_FORK_SOURCE.blockNumber + 2n, { ...reader, async getApp() { return address('7'); } })).rejects.toThrow('implementation mismatch');
    await expect(verifyDeployment(deployment, address('2'), LOCAL_FORK_SOURCE.blockNumber + 2n, { ...reader, async getBlockHash() { return hash('7'); } })).rejects.toThrow('checkpoint hash mismatch');
    await expect(verifyDeployment(deployment, address('7'), LOCAL_FORK_SOURCE.blockNumber + 2n, reader)).rejects.toThrow('not in the deployment');
  });
  it('pins Keeper proxy implementations too', async () => {
    const local = { ...deployment, contracts: { KeeperCore: { address: address('7'), uupsImplementation: address('5') } }, collateralSpender: address('7') };
    await expect(verifyDeployment(local, address('7'), LOCAL_FORK_SOURCE.blockNumber + 2n, reader)).resolves.toBe('KeeperCore');
    await expect(verifyDeployment(local, address('7'), LOCAL_FORK_SOURCE.blockNumber + 2n, { ...reader, async getUupsImplementation() { return address('8'); } })).rejects.toThrow('implementation mismatch');
  });
  it('refuses unpinned proxy contracts', () => {
    expect(() => validateDeployment({ ...deployment, contracts: { DecisionVoting: { address: address('2') } } })).toThrow('Missing proxy pin');
  });
});
