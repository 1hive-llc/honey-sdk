export interface StandingSource {
  standing(human: string, topic: string): string | Promise<string>;
  attested(human: string): boolean | Promise<boolean>;
}

/** Vote weights are evaluated against current standing whenever a score is read. */
export class VotePolicy {
  readonly verifiedWeight: number;
  readonly otherWeight: number;
  constructor(private standing: StandingSource, weights: { verified?: string; other?: string } = {}) {
    const weight = (value: string | undefined, key: string, fallback: number) => {
      if (value === undefined) return fallback;
      if (!/^[1-9]\d*$/.test(value) || Number(value) > 256) throw new Error(`${key} must be an integer between 1 and 256.`);
      return Number(value);
    };
    this.verifiedWeight = weight(weights.verified, 'Verified weight', 3);
    this.otherWeight = weight(weights.other, 'Other weight', 1);
  }
  async attested(account: string): Promise<boolean> { return await this.standing.attested(account); }
  async verified(account: string, topic: string = 'community'): Promise<boolean> {
    return await this.attested(account) && await this.standing.standing(account, topic) === 'good';
  }
  async score(up: string[], down: string[], topic: string = 'community') {
    let verified = 0, others = 0, score = 0;
    for (const [addresses, direction] of [[up, 1], [down, -1]] as const) {
      for (const account of addresses) {
        if (await this.verified(account, topic)) { verified++; score += direction * this.verifiedWeight; }
        else { others++; score += direction * this.otherWeight; }
      }
    }
    return {score, verified, others};
  }
}
