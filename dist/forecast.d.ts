type ChainId = 100 | 10200 | 31337;
type GardenConvictionConfig = {
    decay: string;
    pctBase: string;
};
type ConvictionProposalState = {
    proposalId: string;
    stakedTokens: string;
    convictionLast: string;
    threshold: string;
    blockLast: string;
    requestedAmount: string;
    open: boolean;
    executed: boolean;
};
export type HoneyProposalForecastOutput = {
    proposalId: string;
    chainId: ChainId;
    dao: string;
    currentBlock: string;
    blockLast: string;
    blocksSinceLast: string;
    stakedTokens: string;
    convictionLast: string;
    projectedCurrentConviction: string;
    threshold: string;
    eventualConviction: string;
    currentProgressBps: number;
    eventualProgressBps: number;
    willPassEventually: boolean;
    alreadyExecutable: boolean;
    execution: 'applicable' | 'not-applicable';
    estimatedPassBlock?: string;
    estimatedBlocksUntilPass?: string;
    estimatedSecondsUntilPass?: string;
    estimatedHoursUntilPass?: number;
    assumptions: string[];
    config: Pick<GardenConvictionConfig, 'decay' | 'pctBase'>;
};
export declare function calculateForecast(params: {
    proposal: ConvictionProposalState;
    config: GardenConvictionConfig;
    currentBlock: bigint;
    averageBlockTimeSeconds: number;
    chainId: ChainId;
    dao: string;
}): HoneyProposalForecastOutput;
export {};
