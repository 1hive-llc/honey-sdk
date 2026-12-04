export function buildTxPreview(input) {
    const previewBase = {
        chainId: input.chainId,
        deployment: input.chainId === 100 ? 'production' : input.chainId === 10200 ? 'test-dao' : 'local-fork',
        to: input.to,
        value: input.value ?? '0',
        data: input.data,
        decoded: {
            contractName: input.contractName,
            method: input.method,
            args: input.args ?? {},
            humanSummary: input.humanSummary
        },
        simulation: {
            status: 'not-run'
        }
    };
    if (input.from)
        previewBase.from = input.from;
    return {
        ...previewBase,
        policy: {
            risk: input.risk ?? 'medium',
            requiresConfirmation: true,
            checks: input.checks ?? []
        }
    };
}
