function warningFromString(message) {
    const lower = message.toLowerCase();
    const category = lower.includes('collateral') || lower.includes('penalt') || lower.includes('unlimited') || lower.includes('secret')
        ? 'security'
        : lower.includes('subgraph') || lower.includes('rpc') || lower.includes('stale') || lower.includes('unhealthy')
            ? 'degraded-service'
            : lower.includes('policy') || lower.includes('simulation') || lower.includes('approval')
                ? 'policy'
                : 'operator-guidance';
    const severity = lower.includes('critical') || lower.includes('collateral') || lower.includes('unlimited') ? 'critical' : 'warning';
    return { category, severity, message };
}
export function ok(data, warnings = []) {
    return { ok: true, data, warnings, warningDetails: warnings.map(warningFromString) };
}
export function fail(code, message, details, retryable = false) {
    return {
        ok: false,
        warnings: [],
        warningDetails: [],
        error: { code, message, retryable, details }
    };
}
export function notImplemented(feature) {
    return fail('not_implemented', `${feature} is scaffolded but not implemented yet. Follow GOAL.md milestones.`, undefined, false);
}
export const addressPattern = '^0x[a-fA-F0-9]{40}$';
export const uintStringPattern = '^[0-9]+(\\.[0-9]+)?$';
