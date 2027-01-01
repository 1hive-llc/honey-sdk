const same = (a, b) => a.toLowerCase() === b.toLowerCase();
// Single reviewed entry: chain-100 verified test-dao at manifest source block 49814595
// (KeeperCore -> SortitionModule -> BlockhashRNG), independently verified against the finalized
// chain at block 49976741 including every link and matching runtime code bytes.
const REVIEWED_PUBLIC_COURT_PINS = Object.freeze([Object.freeze({
        label: 'test-dao',
        chainId: 100,
        keeperCore: '0x070f9b6e36d03c670873d673f05cc4cde39cd97d',
        checkpoint: Object.freeze({
            blockNumber: 49814595n,
            blockHash: '0x3d9b3faeeca04c5b8b0c8f140a439588b14d3ac8e6fbe596bc07fa37f5f4a0bd'
        }),
        sortitionModule: '0x3dce610a102fc385237d953f0624aee8a00b4ea2',
        rng: '0xde6368512b66956144742461ecfa10639b12f443',
        rngCodeHash: '0xcf54f7a2a51ee9f70c2d3f139625c701ae6fe40580e67464ff016963e252623a'
    })]);
/** Resolve the reviewed public court pin for a deployment, or undefined.
 * Matches ONLY on the full fixed identity: label 'test-dao', chainId 100, the pinned KeeperCore and the
 * exact checkpoint blockNumber AND blockHash. No chainId-only authority, no caller-supplied pins, and the
 * returned object is frozen shared source — callers cannot alter it. */
export function reviewedPublicCourtPin(deployment) {
    const checkpoint = deployment.checkpoint;
    const core = deployment.contracts.KeeperCore?.address;
    if (deployment.label !== 'test-dao' ||
        deployment.chainId !== 100 ||
        !checkpoint ||
        typeof checkpoint.blockNumber !== 'bigint' ||
        typeof checkpoint.blockHash !== 'string' ||
        typeof core !== 'string')
        return undefined;
    return REVIEWED_PUBLIC_COURT_PINS.find(pin => pin.label === deployment.label &&
        pin.chainId === deployment.chainId &&
        same(pin.keeperCore, core) &&
        pin.checkpoint.blockNumber === checkpoint.blockNumber &&
        same(pin.checkpoint.blockHash, checkpoint.blockHash));
}
