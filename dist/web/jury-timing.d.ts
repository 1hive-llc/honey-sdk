import type { ChainClient } from '../onehive/clients/chain.js';
import type { observeJury } from './jury.js';
type View = Awaited<ReturnType<typeof observeJury>>;
export type JuryTiming = {
    status: 'available' | 'unavailable';
    timeThreshold: string | null;
    transition: string;
    fundedChoices: string[] | null;
};
export declare function readJuryTiming(client: ChainClient, v: View, blockTimestamp?: bigint): Promise<JuryTiming>;
export {};
