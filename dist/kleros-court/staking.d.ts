import type { JurorOrPhaseCommand } from './commands.js';
import { type Snapshot } from './snapshot.js';
export declare function planStaking(s: Snapshot, r: JurorOrPhaseCommand): {
    preview: import("../onehive/schemas.js").TxPreview;
    delivery?: never;
    previousStakeRaw?: never;
    totalLockedRaw?: never;
} | {
    delivery: string;
    previousStakeRaw: string;
    totalLockedRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
} | {
    amountRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
    rng?: never;
} | {
    rng: `0x${string}` | null;
    preview: import("../onehive/schemas.js").TxPreview;
    amountRaw?: never;
};
