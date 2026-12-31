import { type ApprovalSpenders, type Intent } from '../intents.js';
import type { TxPreview } from './schemas.js';
/** Reconstruct only supported actions from the displayed arguments, then compare exact calldata. */
export declare function previewIntent(tx: TxPreview, spenders: ApprovalSpenders): Intent;
