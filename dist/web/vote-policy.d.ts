export interface StandingSource {
    standing(human: string, topic: string): string | Promise<string>;
    attested(human: string): boolean | Promise<boolean>;
}
/** Vote weights are evaluated against current standing whenever a score is read. */
export declare class VotePolicy {
    private standing;
    readonly verifiedWeight: number;
    readonly otherWeight: number;
    constructor(standing: StandingSource, weights?: {
        verified?: string;
        other?: string;
    });
    attested(account: string): Promise<boolean>;
    verified(account: string, topic?: string): Promise<boolean>;
    score(up: string[], down: string[], topic?: string): Promise<{
        score: number;
        verified: number;
        others: number;
    }>;
}
