/*
 * GrapeVine Social — what the public check page says (task 351; the wording: plan v3 step 7, the
 * claims register rows verify.*, and for the badges the owner's words of 2026-11-18, task 351.5).
 *
 * The page is given two things by our server, as data it does not execute: what our own records
 * say about a credential (or which badge types there are), and where to ask (the chains, their
 * public endpoints, the pinned contracts). Everything it says ABOUT THE CHAINS it finds out
 * itself with the checker (checker.js, the script just above this one), in the reader's browser.
 *
 * The sentences are built by the pure functions at the top (linesFor…), which the unit tests
 * call directly. The rest only puts them on the page, as text: nothing here is ever written
 * into the page as markup.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        // Under Node (the tests): the sentences with the checker beside this file, or with one handed in.
        module.exports = factory(require('./checker.js'));
        module.exports.withChecker = factory;
    } else {
        root.GvsPage = factory(root.GvsChecker);
        if (root.document) root.GvsPage.start(root.document);
    }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
    'use strict';

    const CANT = "Can't check right now.";
    // A badge type both chains answered for, and neither contract holds (task 351, 2026-11-23): said in
    // words, never as a zero. Until then the page drew nothing for it, and a page with no badge recorded
    // yet (dev; prd from launch until the first one) showed its introduction and nothing after.
    const NONE_YET = 'None recorded yet: neither chain holds this badge type.';
    const WHO = 'This page does not show who is sharing this link.';
    const CHECKER = "You don't have to trust our page: the same checker is in our public repository.";
    const dateOfDay = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
    const dayOfDate = (date) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
    const count = (n) => Number(n).toLocaleString('en-US');
    const both = (labels) => (labels.length === 2 ? `${labels[0]} and ${labels[1]}` : labels.join(', '));
    const line = (text, mark) => ({ text, mark: mark || null });

    /** What the checker is handed for a credential: the server's answer with its dates as day numbers. */
    function credentialFor(answer) {
        return {
            recordDay: answer.recordDay ? dayOfDate(answer.recordDay) : null, entry: answer.entry, entryProof: answer.entryProof,
            linkDay: answer.linkDay ? dayOfDate(answer.linkDay) : null, linkEntry: answer.linkEntry, linkProof: answer.linkProof,
        };
    }

    /**
     * The sentences for a credential.
     * answer: what our server said. results: the checker's answer per chain (in the order of
     * `chains`), or null while the chains are being asked. chains: [{ name, label }].
     * -> { lead, server: [line], checked: [line], notes: [text] }
     */
    function linesForCredential(answer, results, chains) {
        const label = (name) => (chains.find((c) => c.name === name) || { label: name }).label;
        const server = [];
        const said = { recorded: `Recorded on ${answer.recordDay}.`, 'not-yet-recorded': 'Not yet recorded.', revoked: `Revoked on ${answer.revokedOn}.`, expired: `Expired on ${answer.expires}.` }[answer.state];
        server.push(line(`State: ${said}`));
        server.push(line(`Issued on ${answer.issued}.`), line(`Expires on ${answer.expires}.`));
        if (answer.recordDay) server.push(line(`In the daily record of ${answer.recordDay}.`));
        if (answer.state === 'revoked' && answer.revocationDay) server.push(line(`The revocation is in the daily record of ${answer.revocationDay}.`));
        if (results === null) return { lead: 'Asking the two chains…', server, checked: [line('Asking the two chains…', 'unknown')], notes: [WHO] };

        const checked = [];
        for (const r of results) {
            const name = label(r.chain);
            if (r.record.state === 'recorded') checked.push(line(`${name}: the record of ${answer.recordDay} holds this credential.`, 'good'));
            else if (r.record.state === 'not-recorded') checked.push(line(answer.recordDay ? `${name}: the record of ${answer.recordDay} does NOT hold this credential.` : `${name}: not recorded yet.`, answer.recordDay ? 'bad' : 'unknown'));
            else checked.push(line(`${name}: ${CANT}`, 'unknown'));
            if (answer.linkEntry) {
                if (r.link.state === 'recorded') checked.push(line(`${name}: the record of ${answer.linkDay} ties this link to this credential.`, 'good'));
                else if (r.link.state === 'not-recorded') checked.push(line(answer.linkDay ? `${name}: the record of ${answer.linkDay} does NOT tie this link to this credential.` : `${name}: this link is not in a daily record yet.`, answer.linkDay ? 'bad' : 'unknown'));
                else checked.push(line(`${name}: ${CANT} (the link)`, 'unknown'));
            }
            if (r.revocation.state === 'not-revoked') checked.push(line(`${name}: not in the revocation list, as of the record of ${dateOfDay(r.revocation.upTo)}.`, 'good'));
            else if (r.revocation.state === 'revoked') checked.push(line(`${name}: REVOKED in the record of ${dateOfDay(r.revocation.day)}.`, 'bad'));
            else checked.push(line(`${name}: ${CANT} (the revocation list)`, 'unknown'));
        }

        const summary = C.summaryOf(results);
        const names = (list) => both(list.map(label));
        let lead;
        if (summary.state === 'revoked' || answer.state === 'revoked') lead = answer.revokedOn ? `Revoked on ${answer.revokedOn}.` : 'Revoked.';
        else if (answer.state === 'expired') lead = `Expired on ${answer.expires}.`;
        else if (summary.state === 'recorded') lead = `Recorded on ${names(summary.chains)} on ${answer.recordDay}.`;
        else if (summary.state === 'partly' && summary.chains.length === results.length) lead = `Recorded on ${names(summary.chains)} on ${answer.recordDay}. The revocation list could not be checked.`;
        else if (summary.state === 'partly') lead = `Recorded on ${names(summary.chains)} only.`;
        else if (summary.state === 'not-recorded') lead = answer.recordDay ? 'Not recorded on either chain.' : 'Not yet recorded. The next daily record is written after 00:00 UTC.';
        else lead = CANT;

        const notes = [];
        const cantCheck = summary.cannotCheck || [];
        if (cantCheck.length) notes.push(`${names(cantCheck)}: ${CANT}`);
        // Our server and the chains must say the same thing. When they do not, the chains are right.
        const denied = results.filter((r) => r.record.state === 'not-recorded').map((r) => r.chain);
        if (answer.recordDay && denied.length) notes.push(`Our server says this credential is in the daily record of ${answer.recordDay}. ${names(denied)} ${denied.length === 1 ? 'does' : 'do'} not hold it. Do not rely on it.`);
        if (answer.state !== 'revoked' && summary.state === 'revoked') notes.push('Our server does not say this credential is revoked. The revocation list on the chain does.');
        if (answer.state === 'revoked' && !results.some((r) => r.revocation.state === 'revoked')) notes.push('Our server says this credential is revoked. The revocation is not in a daily record on the chains yet.');
        notes.push(WHO);
        return { lead, server, checked, notes };
    }

    /**
     * The sentences for one badge type. results: the checker's answer per chain, in the order of
     * `chains`. imageHash: the SHA-256 of the image this page shows, worked out by the page.
     * -> { lines: [line] }. A type neither contract holds is the one sentence NONE_YET, never a zero.
     */
    function linesForBadge(type, results, chains, imageHash) {
        const summary = C.badgeSummaryOf(results, imageHash);
        if (summary.state === 'unknown') return { lines: [line(NONE_YET)] };
        if (summary.state === 'cannot-check') return { lines: [line(CANT, 'unknown')] };
        if (summary.state === 'disagree') {
            const lines = [line('The two chains do not agree. Do not rely on this number.', 'bad')];
            results.forEach((r, i) => { if (r.state === 'known') lines.push(line(`${chains[i].label}: ${count(r.given)} of ${count(r.cap)}`)); });
            return { lines };
        }
        const lines = [line(`${count(summary.given)} of ${count(summary.cap)} given out`)];
        results.forEach((r, i) => lines.push(line(`${chains[i].label}: ${count(r.given)}`)));
        lines.push(line('Both chains agree.', 'good'));
        lines.push(line(`Limited to ${count(summary.cap)} badges. The cap is fixed in the public record contract and can never be raised.`));
        if (summary.image === 'matches') lines.push(line('This image matches the fingerprint the contract holds.', 'good'));
        else if (summary.image === 'does-not-match') lines.push(line('This image does NOT match the fingerprint the contract holds.', 'bad'));
        return { lines };
    }

    // ── putting it on the page ───────────────────────────────────────────────────────────────────
    function start(document) {
        const read = (id) => JSON.parse(document.getElementById(id).textContent);
        const config = read('config');
        const data = read('data');
        const main = document.getElementById('main');
        const add = (parent, tag, text, cls) => {
            const node = document.createElement(tag);
            if (text !== undefined && text !== null) node.textContent = text;
            if (cls) node.className = cls;
            parent.appendChild(node);
            return node;
        };
        const clear = () => { while (main.firstChild) main.removeChild(main.firstChild); };
        const list = (title, lines) => {
            add(main, 'h2', title);
            const ul = add(main, 'ul');
            for (const l of lines) add(ul, 'li', l.text, l.mark);
        };
        const link = (parent, text, href) => {
            const a = add(parent, 'a', text);
            a.setAttribute('href', href);
            a.setAttribute('rel', 'noopener noreferrer');
            return a;
        };
        const footer = () => {
            if (config.repository) {
                const p = add(main, 'p', `${CHECKER} `);
                link(p, config.repository, config.repository);
            }
        };
        const chainsOrNull = () => { try { return config.chains.map((c) => C.chainOf(c)); } catch (e) { return null; } };

        if (config.kind === 'message') {
            add(main, 'h1', data.message);
            footer();
            return Promise.resolve();
        }

        if (config.kind === 'credential') {
            const draw = (results) => {
                clear();
                const lines = linesForCredential(data, results, config.chains);
                add(main, 'h1', lines.lead);
                list('What our server says', lines.server);
                const places = (data.chains || []).filter((c) => c.transaction);
                if (places.length) {
                    const p = add(main, 'p', 'The record on each chain: ');
                    places.forEach((c, i) => { if (i) add(p, 'span', ', '); link(p, (config.chains.find((x) => x.name === c.chain) || { label: c.chain }).label, c.transaction); });
                }
                list('What this page checked itself, in your browser', lines.checked);
                for (const note of lines.notes) add(main, 'p', note, 'note');
                const p = add(main, 'p', null, 'note');
                link(p, 'GrapeVine Social badges', 'badges');
                footer();
            };
            draw(null);
            const chains = chainsOrNull();
            const cannot = { state: 'cannot-check', why: 'unreachable' };
            if (!chains) { draw(config.chains.map((c) => ({ chain: c.name, record: cannot, link: cannot, revocation: cannot }))); return Promise.resolve(); }
            const revocations = fetch('revocations', { credentials: 'omit', cache: 'no-store' })
                .then((r) => (r.ok ? r.json() : null)).then((body) => (body && Array.isArray(body.days) ? body.days.map((d) => ({ day: d.day, entries: d.entries })) : null)).catch(() => null);
            return revocations
                .then((days) => Promise.all(chains.map((chain) => C.checkCredentialOnChain(chain, credentialFor(data), days).catch(() => ({ chain: chain.name, record: cannot, link: cannot, revocation: cannot })))))
                .then(draw);
        }

        if (config.kind === 'badges') {
            add(main, 'h1', 'GrapeVine Social badges');
            add(main, 'p', 'The numbers on this page are read from two public blockchains by this page, in your browser. They do not come from our servers.');
            const chains = chainsOrNull();
            const jobs = data.types.map((type) => {
                const section = add(main, 'section');
                const waiting = add(section, 'p', 'Asking the two chains…', 'unknown');
                const bytes = Uint8Array.from(atob(type.image.slice(type.image.indexOf(',') + 1)), (ch) => ch.charCodeAt(0));
                const asked = chains
                    ? Promise.all(chains.map((chain) => C.checkBadgeOnChain(chain, type.name).catch(() => ({ chain: chain.name, state: 'cannot-check', why: 'unreachable' }))))
                    : Promise.resolve(config.chains.map((c) => ({ chain: c.name, state: 'cannot-check', why: 'unreachable' })));
                return Promise.all([asked, C.sha256(bytes).catch(() => null)]).then(([results, imageHash]) => {
                    section.removeChild(waiting);
                    const lines = linesForBadge(type, results, config.chains, imageHash);
                    add(section, 'h2', type.label);
                    const img = add(section, 'img');
                    img.setAttribute('src', type.image);
                    img.setAttribute('alt', type.label);
                    const ul = add(section, 'ul');
                    for (const l of lines.lines) add(ul, 'li', l.text, l.mark);
                    const p = add(section, 'p', 'The contract on each chain: ', 'note');
                    config.chains.forEach((c, i) => { if (i) add(p, 'span', ', '); link(p, c.label, `${c.explorer}/address/${c.contracts[c.contracts.length - 1].address}`); });
                });
            });
            return Promise.all(jobs).then(footer);
        }
        return Promise.resolve();
    }

    return { CANT, NONE_YET, WHO, CHECKER, dateOfDay, dayOfDate, credentialFor, linesForCredential, linesForBadge, start };
}));
