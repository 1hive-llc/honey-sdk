import { isAddress, zeroAddress } from 'viem';
export class QueryFailure extends Error {
    code;
    constructor(code) {
        super(code);
        this.code = code;
    }
}
export const validId = (id) => /^(0|[1-9]\d{0,77})$/.test(id) && BigInt(id) < 2n ** 256n;
export function validAddress(value) {
    return isAddress(value) && value.toLowerCase() !== zeroAddress;
}
