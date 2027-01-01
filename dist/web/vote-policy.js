/** Vote weights are evaluated against current standing whenever a score is read. */
export class VotePolicy {
    standing;
    verifiedWeight;
    otherWeight;
    constructor(standing, weights = {}) {
        this.standing = standing;
        const weight = (value, key, fallback) => {
            if (value === undefined)
                return fallback;
            if (!/^[1-9]\d*$/.test(value) || Number(value) > 256)
                throw new Error(`${key} must be an integer between 1 and 256.`);
            return Number(value);
        };
        this.verifiedWeight = weight(weights.verified, 'Verified weight', 3);
        this.otherWeight = weight(weights.other, 'Other weight', 1);
    }
    async attested(account) { return await this.standing.attested(account); }
    async verified(account, topic = 'community') {
        return await this.attested(account) && await this.standing.standing(account, topic) === 'good';
    }
    async score(up, down, topic = 'community') {
        let verified = 0, others = 0, score = 0;
        for (const [addresses, direction] of [[up, 1], [down, -1]]) {
            for (const account of addresses) {
                if (await this.verified(account, topic)) {
                    verified++;
                    score += direction * this.verifiedWeight;
                }
                else {
                    others++;
                    score += direction * this.otherWeight;
                }
            }
        }
        return { score, verified, others };
    }
}
