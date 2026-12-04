type ChainId = 100 | 10200 | 31337;
type GardenConvictionConfig = { decay: string; pctBase: string };
type ConvictionProposalState = { proposalId: string; stakedTokens: string; convictionLast: string; threshold: string; blockLast: string; requestedAmount: string; open: boolean; executed: boolean };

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


function formatTokenAmount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(6).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

export function calculateForecast(params: { proposal: ConvictionProposalState; config: GardenConvictionConfig; currentBlock: bigint; averageBlockTimeSeconds: number; chainId: ChainId; dao: string }): HoneyProposalForecastOutput {
  const staked = Number(BigInt(params.proposal.stakedTokens)) / 1e18;
  const convictionLast = Number(BigInt(params.proposal.convictionLast)) / 1e18;
  const threshold = Number(BigInt(params.proposal.threshold)) / 1e18;
  const blockLast = BigInt(params.proposal.blockLast);
  const blocksSinceLast = params.currentBlock > blockLast ? params.currentBlock - blockLast : 0n;
  const decay = Number(params.config.decay);
  const pctBase = Number(params.config.pctBase);
  const alpha = decay / pctBase;
  const eventualConviction = alpha > 0 && alpha < 1 ? staked / (1 - alpha) : staked;
  const projectedCurrentConviction = eventualConviction - (eventualConviction - convictionLast) * Math.pow(alpha, Number(blocksSinceLast));
  const signaling = BigInt(params.proposal.requestedAmount) === 0n;
  const currentProgressBps = signaling ? 0 : threshold > 0 ? Math.floor(projectedCurrentConviction / threshold * 10_000) : 10_000;
  const eventualProgressBps = signaling ? 0 : threshold > 0 ? Math.floor(eventualConviction / threshold * 10_000) : 10_000;
  const willPassEventually = !signaling && (threshold === 0 || eventualConviction >= threshold);
  const alreadyExecutable = params.proposal.open && !params.proposal.executed && BigInt(params.proposal.requestedAmount) > 0n && threshold > 0 && projectedCurrentConviction >= threshold;
  const output: HoneyProposalForecastOutput = {
    proposalId: params.proposal.proposalId,
    chainId: params.chainId,
    dao: params.dao,
    currentBlock: params.currentBlock.toString(),
    blockLast: blockLast.toString(),
    blocksSinceLast: blocksSinceLast.toString(),
    stakedTokens: formatTokenAmount(staked),
    convictionLast: formatTokenAmount(convictionLast),
    projectedCurrentConviction: formatTokenAmount(projectedCurrentConviction),
    threshold: formatTokenAmount(threshold),
    eventualConviction: formatTokenAmount(eventualConviction),
    currentProgressBps,
    eventualProgressBps,
    willPassEventually,
    alreadyExecutable,
    execution: signaling ? 'not-applicable' : 'applicable',
    assumptions: [
      'Assumes current staked support remains unchanged.',
      `Assumes average block time of ${params.averageBlockTimeSeconds} seconds for wall-clock estimates.`,
      'Projection uses Gardens subgraph conviction decay/pctBase config and latest RPC proposal state.'
    ],
    config: { decay: params.config.decay, pctBase: params.config.pctBase }
  };
  if (willPassEventually && !alreadyExecutable && threshold > 0 && eventualConviction > threshold && convictionLast < threshold) {
    const numerator = (eventualConviction - threshold) / (eventualConviction - convictionLast);
    if (numerator > 0 && numerator < 1 && alpha > 0 && alpha < 1) {
      const blocksFromLast = Math.log(numerator) / Math.log(alpha);
      const remainingBlocks = Math.max(0, Math.ceil(blocksFromLast - Number(blocksSinceLast)));
      output.estimatedPassBlock = (blockLast + BigInt(Math.ceil(blocksFromLast))).toString();
      output.estimatedBlocksUntilPass = String(remainingBlocks);
      output.estimatedSecondsUntilPass = String(Math.ceil(remainingBlocks * params.averageBlockTimeSeconds));
      output.estimatedHoursUntilPass = Math.round(remainingBlocks * params.averageBlockTimeSeconds / 36) / 100;
    }
  }
  return output;
}
