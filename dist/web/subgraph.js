import { getAddress, hexToString, isAddress } from 'viem';
async function graphJson(response) {
    if (!response.body)
        throw Error('Missing response');
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
        const part = await reader.read();
        if (part.done)
            break;
        total += part.value.byteLength;
        if (total > 1048576) {
            await reader.cancel();
            throw Error('Response too large');
        }
        chunks.push(part.value);
    }
    const decoder = new TextDecoder();
    const text = chunks.map(chunk => decoder.decode(chunk, { stream: true })).join('') + decoder.decode();
    return JSON.parse(text);
}
async function canonical(meta, check) { return !check || (typeof meta?.block?.hash === 'string' && /^0x[0-9a-f]{64}$/i.test(meta.block.hash) && await check(meta.block.number, meta.block.hash)); }
/** A missing, malformed, stale or unhealthy index is never authoritative. */
export async function indexedProposal(url, id, chainBlock, request = fetch, floor = 0n, expected, check) {
    try {
        const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($id: ID!) { _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } proposal(id:$id) { title link creator requestedAmount stable beneficiary actionId createdAt } }', variables: { id: String(id) } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!r.ok)
            return null;
        const body = await graphJson(r);
        const meta = body?.data?._meta, p = body?.data?.proposal;
        if ((expected && (!body?.data?.deployment || Object.entries(expected).some(([key, value]) => typeof body.data.deployment[key] !== 'string' || body.data.deployment[key].toLowerCase() !== value.toLowerCase()))) || body.errors || meta?.hasIndexingErrors !== false || !Number.isSafeInteger(meta?.block?.number) || meta.block.number < 0 || BigInt(meta.block.number) > chainBlock || BigInt(meta.block.number) < floor || chainBlock - BigInt(meta.block.number) > 12n || !(await canonical(meta, check)) || !p || typeof p.title !== 'string' || p.title.length > 160 || !/^0x(?:[0-9a-f]{2})*$/i.test(p.link) || p.link.length > 4098 || !isAddress(p.creator) || !isAddress(p.beneficiary) || typeof p.stable !== 'boolean' || !/^(0|[1-9]\d{0,10})$/.test(p.createdAt) || !/^(0|[1-9]\d{0,77})$/.test(p.requestedAmount) || !/^(0|[1-9]\d{0,77})$/.test(p.actionId) || BigInt(p.requestedAmount) >= 2n ** 256n || BigInt(p.actionId) >= 2n ** 256n)
            return null;
        return { title: p.title, link: hexToString(p.link), submitter: getAddress(p.creator), amount: BigInt(p.requestedAmount), stable: p.stable, beneficiary: getAddress(p.beneficiary), actionId: BigInt(p.actionId), createdAt: p.createdAt };
    }
    catch {
        return null;
    }
}
export async function indexStatus(url, head, request = fetch, now = Date.now(), check) {
    try {
        const response = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: '{ _meta { block { number timestamp hash } hasIndexingErrors } }' }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!response.ok)
            return null;
        const body = await graphJson(response), meta = body?.data?._meta, block = meta?.block;
        if (body.errors || typeof meta?.hasIndexingErrors !== 'boolean' || !Number.isSafeInteger(block?.number) || block.number < 0 || BigInt(block.number) > head || !Number.isSafeInteger(block?.timestamp) || block.timestamp < 0 || block.timestamp * 1000 > now + 60000 || !(await canonical(meta, check)))
            return null;
        return { lagSeconds: head - BigInt(block.number) > 12n ? Math.max(0, Math.floor(now / 1000) - block.timestamp) : null, errors: meta.hasIndexingErrors };
    }
    catch {
        return null;
    }
}
export async function indexedSupport(url, account, head, expected, request = fetch, floor = 0n, check) {
    try {
        const response = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($member: Bytes!) { _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } proposalSupports(first:1000,where:{member:$member,amount_gt:"0"}) { amount proposal { id } } }', variables: { member: account.toLowerCase() } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!response.ok)
            return null;
        const body = await graphJson(response), d = body?.data, block = d?._meta?.block?.number;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(block) || block < 0 || BigInt(block) > head || BigInt(block) < floor || head - BigInt(block) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([key, value]) => typeof d.deployment[key] !== 'string' || d.deployment[key].toLowerCase() !== value.toLowerCase()) || !Array.isArray(d.proposalSupports) || d.proposalSupports.length >= 1000)
            return null;
        const seen = new Set();
        let total = 0n;
        const proposals = d.proposalSupports.map((row) => { const id = row?.proposal?.id, amount = row?.amount; if (typeof id !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(id) || seen.has(id) || typeof amount !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(amount) || BigInt(amount) >= 2n ** 256n)
            throw Error(); seen.add(id); total += BigInt(amount); return { proposalId: id, stakeRaw: amount }; });
        if (total >= 2n ** 256n)
            return null;
        return { totalStakeRaw: String(total), proposals };
    }
    catch {
        return null;
    }
}
export async function indexedProposalPage(url, head, expected, page, request = fetch, floor = 0n, check) {
    try {
        const response = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($skip:Int!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } proposals(first:9,skip:$skip,orderBy:number,orderDirection:desc,where:{abstain:false}) { id title link status } }', variables: { skip: (page - 1) * 8 } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!response.ok)
            return null;
        const body = await graphJson(response), d = body?.data, block = d?._meta?.block?.number;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(block) || block < 0 || BigInt(block) > head || BigInt(block) < floor || head - BigInt(block) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([key, value]) => typeof d.deployment[key] !== 'string' || d.deployment[key].toLowerCase() !== value.toLowerCase()) || !Array.isArray(d.proposals) || d.proposals.length > 9)
            return null;
        const seen = new Set();
        const rows = d.proposals.map((row) => { if (typeof row.id !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(row.id) || seen.has(row.id) || typeof row.title !== 'string' || row.title.length > 160 || typeof row.status !== 'string' || !['Active', 'Paused', 'Executed', 'Cancelled', 'Unknown'].includes(row.status) || typeof row.link !== 'string' || !/^0x(?:[0-9a-f]{2})*$/i.test(row.link) || row.link.length > 4098)
            throw Error(); seen.add(row.id); return { kind: 'proposals', id: row.id, title: row.title, state: row.status, link: hexToString(row.link) }; });
        return { rows: rows.slice(0, 8), hasNext: rows.length > 8, indexBlock: String(block) };
    }
    catch {
        return null;
    }
}
export async function indexedDecision(url, id, head, expected, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($id:ID!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } decision(id:$id) { creator context executionScript executedAt } }', variables: { id: String(id) } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number, v = d?.decision;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(b) || b < 0 || BigInt(b) > head || BigInt(b) < floor || head - BigInt(b) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([k, x]) => typeof d.deployment[k] !== 'string' || d.deployment[k].toLowerCase() !== x.toLowerCase()) || !v || !isAddress(v.creator) || typeof v.context !== 'string' || !/^0x(?:[0-9a-f]{2})*$/i.test(v.context) || v.context.length > 8194 || typeof v.executionScript !== 'string' || !/^0x(?:[0-9a-f]{2})*$/i.test(v.executionScript) || v.executionScript.length > 131074 || !(v.executedAt === null || typeof v.executedAt === 'string' && /^(0|[1-9]\d{0,10})$/.test(v.executedAt)))
            return null;
        return { creator: getAddress(v.creator), context: v.context, executionScript: v.executionScript, executedAt: v.executedAt === null ? null : BigInt(v.executedAt) };
    }
    catch {
        return null;
    }
}
export async function indexedSupportHistory(url, id, from, to, head, expected, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($id:String!,$from:BigInt!,$to:BigInt!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } supportEvents(first:1000,where:{proposal:$id,blockNumber_gte:$from,blockNumber_lte:$to}) { member amount direction blockNumber logIndex } }', variables: { id: String(id), from: String(from), to: String(to) } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(b) || b < 0 || BigInt(b) > head || BigInt(b) < floor || head - BigInt(b) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([k, x]) => typeof d.deployment[k] !== 'string' || d.deployment[k].toLowerCase() !== x.toLowerCase()) || !Array.isArray(d.supportEvents) || d.supportEvents.length >= 1000)
            return null;
        return d.supportEvents.map((v) => { if (!isAddress(v.member) || typeof v.amount !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(v.amount) || BigInt(v.amount) >= 2n ** 256n || !['Added', 'Withdrawn'].includes(v.direction) || typeof v.blockNumber !== 'string' || !/^\d{1,20}$/.test(v.blockNumber) || BigInt(v.blockNumber) < from || BigInt(v.blockNumber) > to || typeof v.logIndex !== 'string' || !/^\d{1,10}$/.test(v.logIndex) || !Number.isSafeInteger(Number(v.logIndex)))
            throw Error(); return { account: getAddress(v.member), proposalId: id, amount: BigInt(v.amount), added: v.direction === 'Added', blockNumber: BigInt(v.blockNumber), logIndex: Number(v.logIndex) }; });
    }
    catch {
        return null;
    }
}
const UINT_RE = /^(0|[1-9]\d{0,77})$/;
const POS_UINT_RE = /^[1-9]\d{0,77}$/;
const INT_RE = /^-?(?:0|[1-9]\d{0,77})$/;
const BLOCK_RE = /^\d{1,20}$/;
const LOG_INDEX_RE = /^\d{1,10}$/;
const TIMESTAMP_RE = /^(0|[1-9]\d{0,10})$/;
const TX_LOG_ID_RE = /^(0x[0-9a-f]{64})-(\d{1,10})$/i;
const MAX_UINT256 = 2n ** 256n;
const MIN_INT256 = -(2n ** 255n);
const MAX_INT256 = 2n ** 255n;
function deploymentMatches(deployment, expected) {
    return Boolean(deployment &&
        Object.entries(expected).every(([key, value]) => typeof deployment[key] === 'string' && deployment[key].toLowerCase() === value.toLowerCase()));
}
function parseTxLogId(id, logIndex) {
    if (typeof id !== 'string')
        return null;
    const match = TX_LOG_ID_RE.exec(id);
    if (!match || match[2] !== String(logIndex))
        return null;
    return match[1].toLowerCase();
}
function compareLogOrder(a, b) {
    return a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : a.logIndex - b.logIndex;
}
export async function indexedCaseCandidates(url, head, expected, page, request = fetch, floor = 0n, check, options) {
    try {
        const filter = options?.includeResolved ? 'status_in:["Disputed","Accepted","Rejected","Voided"]' : 'status:"Disputed"';
        const r = await request(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                query: `{ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } challenges(first:1000,where:{${filter}},orderBy:createdAt,orderDirection:desc) { id actionId app } proposalActions(first:1000) { id proposal { id title } } decisionChallenges(first:1000) { id decision { id } } }`,
            }),
            redirect: 'error',
            signal: AbortSignal.timeout(2000),
        });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors ||
            d?._meta?.hasIndexingErrors !== false ||
            !Number.isSafeInteger(b) ||
            b < 0 ||
            BigInt(b) > head ||
            BigInt(b) < floor ||
            head - BigInt(b) > 12n ||
            !(await canonical(d._meta, check)) ||
            !deploymentMatches(d.deployment, expected) ||
            !Array.isArray(d.challenges) ||
            d.challenges.length >= 1000 ||
            !Array.isArray(d.proposalActions) ||
            d.proposalActions.length >= 1000 ||
            !Array.isArray(d.decisionChallenges) ||
            d.decisionChallenges.length >= 1000)
            return null;
        const proposalMap = new Map();
        for (const a of d.proposalActions) {
            if (typeof a?.id !== 'string' || typeof a?.proposal?.id !== 'string' || !UINT_RE.test(a.proposal.id) || typeof a.proposal.title !== 'string' || a.proposal.title.length > 160 || proposalMap.has(a.id))
                return null;
            proposalMap.set(a.id, a.proposal);
        }
        const decisionMap = new Map();
        for (const dc of d.decisionChallenges) {
            if (typeof dc?.id !== 'string' || !POS_UINT_RE.test(dc.id) || typeof dc?.decision?.id !== 'string' || !UINT_RE.test(dc.decision.id) || decisionMap.has(dc.id))
                return null;
            decisionMap.set(dc.id, dc.decision.id);
        }
        const seenActions = new Set(), seenProposals = new Set(), seenDecisions = new Set();
        const all = [];
        const cvAddr = expected.convictionVoting.toLowerCase(), dvAddr = expected.decisionVoting.toLowerCase();
        for (const c of d.challenges) {
            if (typeof c?.id !== 'string' || !POS_UINT_RE.test(c.id) || typeof c?.actionId !== 'string' || !UINT_RE.test(c.actionId) || typeof c.app !== 'string')
                throw Error();
            const app = c.app.toLowerCase();
            if (app === cvAddr) {
                const p = proposalMap.get(c.actionId);
                if (!p)
                    throw Error();
                if (seenActions.has(c.actionId) || seenProposals.has(p.id))
                    continue;
                seenActions.add(c.actionId);
                seenProposals.add(p.id);
                all.push({ kind: 'proposals', id: p.id, title: p.title, state: 'Unknown' });
            }
            else if (app === dvAddr) {
                const decisionId = decisionMap.get(c.id);
                if (decisionId === undefined)
                    throw Error();
                if (seenActions.has(c.actionId) || seenDecisions.has(decisionId))
                    continue;
                seenActions.add(c.actionId);
                seenDecisions.add(decisionId);
                all.push({ kind: 'votes', id: decisionId, title: '', state: 'Unknown' });
            }
            else {
                throw Error();
            }
        }
        const skip = (page - 1) * 8, items = all.slice(skip, skip + 8);
        return { items, indexBlock: String(b), hasNext: all.length > skip + 8, scanned: items.length, unknown: 0, indexingErrors: false };
    }
    catch {
        return null;
    }
}
export async function indexedAccountProposals(url, account, head, expected, page, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($creator:Bytes!,$skip:Int!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } proposals(first:9,skip:$skip,orderBy:number,orderDirection:desc,where:{creator:$creator,abstain:false}) { id title status } }', variables: { creator: account.toLowerCase(), skip: (page - 1) * 8 } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(b) || b < 0 || BigInt(b) > head || BigInt(b) < floor || head - BigInt(b) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([k, x]) => typeof d.deployment[k] !== 'string' || d.deployment[k].toLowerCase() !== x.toLowerCase()) || !Array.isArray(d.proposals) || d.proposals.length > 9)
            return null;
        const seen = new Set();
        const rows = d.proposals.map((v) => { if (typeof v.id !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(v.id) || seen.has(v.id) || typeof v.title !== 'string' || v.title.length > 160 || !['Active', 'Paused', 'Executed', 'Cancelled', 'Unknown'].includes(v.status))
            throw Error(); seen.add(v.id); return { kind: 'proposals', id: v.id, title: v.title, state: v.status }; });
        return { rows: rows.slice(0, 8), hasNext: rows.length > 8, unreadable: 0 };
    }
    catch {
        return null;
    }
}
export async function indexedChallengeEvents(url, from, to, head, expected, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'query($from:BigInt!,$to:BigInt!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } challenges(first:1000,where:{blockNumber_gte:$from,blockNumber_lte:$to}) { id actionId blockNumber logIndex } }', variables: { from: String(from), to: String(to) } }), redirect: 'error', signal: AbortSignal.timeout(2000) });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors || d?._meta?.hasIndexingErrors !== false || !Number.isSafeInteger(b) || b < 0 || BigInt(b) > head || BigInt(b) < floor || head - BigInt(b) > 12n || !(await canonical(d._meta, check)) || !d.deployment || Object.entries(expected).some(([k, x]) => typeof d.deployment[k] !== 'string' || d.deployment[k].toLowerCase() !== x.toLowerCase()) || !Array.isArray(d.challenges) || d.challenges.length >= 1000)
            return null;
        return d.challenges.map((v) => { if (typeof v.id !== 'string' || !/^[1-9]\d{0,77}$/.test(v.id) || typeof v.actionId !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(v.actionId) || typeof v.blockNumber !== 'string' || !/^\d{1,20}$/.test(v.blockNumber) || BigInt(v.blockNumber) < from || BigInt(v.blockNumber) > to || typeof v.logIndex !== 'string' || !/^\d{1,10}$/.test(v.logIndex) || !Number.isSafeInteger(Number(v.logIndex)))
            throw Error(); return { actionId: BigInt(v.actionId), challengeId: BigInt(v.id), blockNumber: BigInt(v.blockNumber), logIndex: Number(v.logIndex) }; });
    }
    catch {
        return null;
    }
}
export async function indexedCourtEvidence(url, adapterDisputeId, from, to, head, expected, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                query: 'query($id:BigInt!,$from:BigInt!,$to:BigInt!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } courtEvidences(first:1000,where:{adapterDisputeId:$id,blockNumber_gte:$from,blockNumber_lte:$to},orderBy:blockNumber,orderDirection:asc) { id submitter evidence blockNumber logIndex timestamp } }',
                variables: { id: String(adapterDisputeId), from: String(from), to: String(to) },
            }),
            redirect: 'error',
            signal: AbortSignal.timeout(2000),
        });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors ||
            d?._meta?.hasIndexingErrors !== false ||
            !Number.isSafeInteger(b) ||
            b < 0 ||
            BigInt(b) > head ||
            BigInt(b) < floor ||
            head - BigInt(b) > 12n ||
            !(await canonical(d._meta, check)) ||
            !deploymentMatches(d.deployment, expected) ||
            !Array.isArray(d.courtEvidences) ||
            d.courtEvidences.length >= 1000)
            return null;
        const indexedBlock = BigInt(b);
        const seen = new Set();
        const rows = d.courtEvidences.map((v) => {
            if (!isAddress(v?.submitter) ||
                typeof v.evidence !== 'string' ||
                !/^0x(?:[0-9a-f]{2})*$/i.test(v.evidence) ||
                v.evidence.length > 16386 ||
                typeof v.blockNumber !== 'string' ||
                !BLOCK_RE.test(v.blockNumber) ||
                typeof v.logIndex !== 'string' ||
                !LOG_INDEX_RE.test(v.logIndex) ||
                typeof v.timestamp !== 'string' ||
                !TIMESTAMP_RE.test(v.timestamp))
                throw Error();
            const blockNumber = BigInt(v.blockNumber);
            const logIndex = Number(v.logIndex);
            if (blockNumber < from || blockNumber > to || blockNumber > indexedBlock || !Number.isSafeInteger(logIndex))
                throw Error();
            const transactionHash = parseTxLogId(v.id, logIndex);
            if (!transactionHash)
                throw Error();
            const key = `${v.blockNumber}:${logIndex}`;
            if (seen.has(key))
                throw Error();
            seen.add(key);
            return {
                submitter: getAddress(v.submitter),
                evidence: v.evidence,
                transactionHash,
                blockNumber,
                logIndex,
                timestamp: BigInt(v.timestamp),
            };
        });
        rows.sort(compareLogOrder);
        return rows;
    }
    catch {
        return null;
    }
}
export async function indexedCourtHistory(url, coreDisputeId, roundId, juror, from, to, head, expected, request = fetch, floor = 0n, check) {
    try {
        const r = await request(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                query: 'query($id:BigInt!,$roundId:BigInt!,$juror:Bytes!,$from:BigInt!,$to:BigInt!){ _meta { block { number hash } hasIndexingErrors } deployment(id:"current") { convictionVoting decisionVoting agreement honey } courtPeriodChanges(first:1000,where:{coreDisputeId:$id,blockNumber_gte:$from,blockNumber_lte:$to},orderBy:blockNumber,orderDirection:asc) { period blockNumber logIndex timestamp } courtVotes(first:1000,where:{coreDisputeId:$id,juror:$juror,blockNumber_gte:$from,blockNumber_lte:$to},orderBy:blockNumber,orderDirection:asc) { voteIds choice justification blockNumber logIndex timestamp } courtRewardPenalties(first:1000,where:{coreDisputeId:$id,roundId:$roundId,blockNumber_gte:$from,blockNumber_lte:$to},orderBy:blockNumber,orderDirection:asc) { id juror amountPnk amountFee feeToken blockNumber logIndex timestamp } }',
                variables: { id: String(coreDisputeId), roundId: String(roundId), juror: juror.toLowerCase(), from: String(from), to: String(to) },
            }),
            redirect: 'error',
            signal: AbortSignal.timeout(2000),
        });
        if (!r.ok)
            return null;
        const body = await graphJson(r), d = body?.data, b = d?._meta?.block?.number;
        if (body.errors ||
            d?._meta?.hasIndexingErrors !== false ||
            !Number.isSafeInteger(b) ||
            b < 0 ||
            BigInt(b) > head ||
            BigInt(b) < floor ||
            head - BigInt(b) > 12n ||
            !(await canonical(d._meta, check)) ||
            !deploymentMatches(d.deployment, expected) ||
            !Array.isArray(d.courtPeriodChanges) ||
            d.courtPeriodChanges.length >= 1000 ||
            !Array.isArray(d.courtVotes) ||
            d.courtVotes.length >= 1000 ||
            !Array.isArray(d.courtRewardPenalties) ||
            d.courtRewardPenalties.length >= 1000)
            return null;
        const indexBlock = BigInt(b);
        const parseMeta = (v, seen) => {
            if (typeof v?.blockNumber !== 'string' ||
                !BLOCK_RE.test(v.blockNumber) ||
                typeof v.logIndex !== 'string' ||
                !LOG_INDEX_RE.test(v.logIndex) ||
                typeof v.timestamp !== 'string' ||
                !TIMESTAMP_RE.test(v.timestamp))
                throw Error();
            const blockNumber = BigInt(v.blockNumber);
            const logIndex = Number(v.logIndex);
            if (blockNumber < from || blockNumber > to || blockNumber > indexBlock || !Number.isSafeInteger(logIndex))
                throw Error();
            const key = `${v.blockNumber}:${logIndex}`;
            if (seen.has(key))
                throw Error();
            seen.add(key);
            return { blockNumber, logIndex, timestamp: BigInt(v.timestamp) };
        };
        const seenPeriods = new Set();
        const periods = d.courtPeriodChanges.map((v) => {
            const meta = parseMeta(v, seenPeriods);
            if (!Number.isInteger(v.period) || v.period < 0 || v.period > 4)
                throw Error();
            return { period: v.period, ...meta };
        });
        periods.sort(compareLogOrder);
        const seenVotes = new Set();
        const votes = d.courtVotes.map((v) => {
            const meta = parseMeta(v, seenVotes);
            if (!Array.isArray(v.voteIds) ||
                v.voteIds.length > 64 ||
                typeof v.choice !== 'string' ||
                !UINT_RE.test(v.choice) ||
                typeof v.justification !== 'string' ||
                v.justification.length > 2048)
                throw Error();
            const choice = BigInt(v.choice);
            if (choice >= MAX_UINT256)
                throw Error();
            const voteIds = v.voteIds.map((id) => {
                if (typeof id !== 'string' || !UINT_RE.test(id))
                    throw Error();
                const parsed = BigInt(id);
                if (parsed >= MAX_UINT256)
                    throw Error();
                return parsed;
            });
            return { voteIds, choice, justification: v.justification, ...meta };
        });
        votes.sort(compareLogOrder);
        const seenRewards = new Set();
        const rewards = d.courtRewardPenalties.map((v) => {
            const meta = parseMeta(v, seenRewards);
            if (!isAddress(v.juror) ||
                !isAddress(v.feeToken) ||
                typeof v.amountPnk !== 'string' ||
                !INT_RE.test(v.amountPnk) ||
                typeof v.amountFee !== 'string' ||
                !UINT_RE.test(v.amountFee))
                throw Error();
            const amountPnk = BigInt(v.amountPnk);
            const amountFee = BigInt(v.amountFee);
            if (amountPnk < MIN_INT256 || amountPnk >= MAX_INT256 || amountFee >= MAX_UINT256)
                throw Error();
            const transactionHash = parseTxLogId(v.id, meta.logIndex);
            if (!transactionHash)
                throw Error();
            return {
                account: getAddress(v.juror),
                amountPnk,
                amountFee,
                feeToken: getAddress(v.feeToken),
                transactionHash,
                ...meta,
            };
        });
        rewards.sort(compareLogOrder);
        return { indexBlock, periods, votes, rewards };
    }
    catch {
        return null;
    }
}
