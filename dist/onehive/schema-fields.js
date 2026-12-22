import { addressPattern } from './schemas.js';
export const chainIdSchema = { enum: [100, 10200, 31337] };
export const addressSchema = { type: 'string', pattern: addressPattern };
export const fromSchema = addressSchema;
export const uintIdSchema = { oneOf: [{ type: 'string' }, { type: 'number' }] };
export const amountStringSchema = { type: 'string', pattern: '^\\d+(\\.\\d+)?$' };
export const hexBytesSchema = { type: 'string', pattern: '^0x[a-fA-F0-9]*$' };
export const bytes32Schema = { type: 'string', pattern: '^0x[a-fA-F0-9]{64}$' };
export function commonTxFields() {
    return { from: fromSchema, chainId: chainIdSchema };
}
