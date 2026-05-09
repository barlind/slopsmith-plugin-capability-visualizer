(function () {
    'use strict';

    let lastSnapshot = null;
    let refreshQueued = false;

    function api() {
        return window.slopsmith && window.slopsmith.capabilities;
    }

    function escapeHtml(value) {
        return String(value || '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
        }[c]));
    }

    function summaryPill(label, value, tone = 'neutral') {
        const border = tone === 'warn' ? 'border-amber-400/60 text-amber-300'
            : tone === 'ok' ? 'border-green-500/40 text-gray-300'
                : 'border-gray-700 text-gray-400';
        return `<span class="inline-flex items-center gap-2 min-h-7 px-3 py-1 rounded-full bg-dark-700/70 border ${border}">
            <span>${escapeHtml(label)}</span><strong class="text-gray-100 tabular-nums">${escapeHtml(value)}</strong>
        </span>`;
    }

    function roles(participant) {
        const values = Array.isArray(participant.roles) ? participant.roles : [];
        return values.length ? values.join(', ') : 'declared';
    }

    function formatConflict(conflict) {
        const type = conflict && conflict.type ? String(conflict.type) : 'conflict';
        if (type === 'missing-order-peer') {
            const participant = conflict.participant || 'participant';
            const peer = conflict.peer || 'peer';
            const relation = String(conflict.reason || '').startsWith('before') ? 'before' : 'after';
            return `${participant} declares ${relation} ${peer}, but ${peer} is not registered yet`;
        }
        if (conflict && conflict.reason) return conflict.reason;
        return type;
    }

    function renderParticipant(participant) {
        const commands = Array.isArray(participant.commands) && participant.commands.length
            ? participant.commands.join(', ')
            : 'none';
        const events = Array.isArray(participant.events) && participant.events.length
            ? participant.events.join(', ')
            : 'none';
        return `<div class="rounded-md border border-gray-800 bg-dark-700/45 px-3 py-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="text-blue-200">${escapeHtml(participant.pluginId)}</strong>
                <span class="text-[10px] uppercase tracking-wider text-gray-500">${escapeHtml(participant.mode || 'active')}</span>
            </div>
            <div class="mt-1 text-xs text-gray-400">${escapeHtml(roles(participant))}</div>
            <div class="mt-2 grid grid-cols-1 gap-1 text-[10px] text-gray-500 md:grid-cols-2">
                <div><span class="text-gray-600">Commands:</span> ${escapeHtml(commands)}</div>
                <div><span class="text-gray-600">Events:</span> ${escapeHtml(events)}</div>
            </div>
        </div>`;
    }

    function renderPipeline(pipeline) {
        const participants = Array.isArray(pipeline.participants) ? pipeline.participants : [];
        const order = Array.isArray(pipeline.order) ? pipeline.order : [];
        const conflicts = Array.isArray(pipeline.conflicts) ? pipeline.conflicts : [];
        const conflictHtml = conflicts.length
            ? `<div class="mt-3 rounded-md border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">${conflicts.map(c => escapeHtml(formatConflict(c))).join('<br>')}</div>`
            : '';
        return `<section class="rounded-lg border border-gray-800 bg-dark-800/45 p-4">
            <div class="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                    <h3 class="text-lg font-semibold text-white">${escapeHtml(pipeline.name)}</h3>
                    <div class="mt-1 text-xs text-gray-500">${escapeHtml(order.join(' -> ') || 'unresolved')}</div>
                </div>
                <span class="text-[10px] uppercase tracking-wider ${conflicts.length ? 'text-amber-300' : 'text-green-400'}">${conflicts.length ? `${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'}` : 'ready'}</span>
            </div>
            ${conflictHtml}
            <div class="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">${participants.map(renderParticipant).join('') || '<div class="text-sm text-gray-600">No participants</div>'}</div>
        </section>`;
    }

    function renderDecision(decision) {
        const label = [decision.capability, decision.command].filter(Boolean).join('.') || decision.commandId || 'command';
        return `<div class="rounded-md border border-gray-800 bg-dark-700/45 px-3 py-2">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-gray-200">${escapeHtml(label)}</span>
                <strong class="text-[10px] uppercase tracking-wider text-blue-200">${escapeHtml(decision.outcome || 'unknown')}</strong>
            </div>
            <div class="mt-1 text-xs text-gray-500">${escapeHtml(decision.reason || decision.participant || '')}</div>
        </div>`;
    }

    function renderList(title, items, renderer, empty) {
        return `<section class="rounded-lg border border-gray-800 bg-dark-800/45 p-4">
            <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-3">${escapeHtml(title)}</h3>
            <div class="space-y-2">${items.length ? items.map(renderer).join('') : `<div class="text-sm text-gray-600">${escapeHtml(empty)}</div>`}</div>
        </section>`;
    }

    function renderKeyValue(item) {
        const title = item.capability || item.shimId || item.source || item.command || 'entry';
        const detail = item.reason || item.legacySurface || item.target || item.status || '';
        return `<div class="rounded-md border border-gray-800 bg-dark-700/45 px-3 py-2">
            <div class="text-gray-200">${escapeHtml(title)}</div>
            <div class="mt-1 text-xs text-gray-500">${escapeHtml(detail)}</div>
        </div>`;
    }

    function syncFilter(pipelines, selected) {
        const filter = document.getElementById('capviz-filter');
        if (!filter) return '';
        const names = pipelines.map(p => p.name).sort((a, b) => a.localeCompare(b));
        filter.innerHTML = '<option value="">All capabilities</option>'
            + names.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
        filter.value = names.includes(selected) ? selected : '';
        return filter.value;
    }

    function snapshot() {
        const caps = api();
        if (!caps || typeof caps.snapshotDiagnostics !== 'function') return null;
        return caps.snapshotDiagnostics();
    }

    function render() {
        const root = document.getElementById('capviz-root');
        const status = document.getElementById('capviz-status');
        if (!root) return;
        const current = snapshot();
        if (!current) {
            root.innerHTML = '<div class="rounded-lg border border-gray-800 bg-dark-800/45 p-4 text-sm text-gray-500">Capability registry unavailable.</div>';
            if (status) status.textContent = '';
            return;
        }
        lastSnapshot = current;
        const pipelines = Array.isArray(current.pipelines) ? current.pipelines : [];
        const conflicts = Array.isArray(current.conflicts) ? current.conflicts : [];
        const missing = Array.isArray(current.missingProviders) ? current.missingProviders : [];
        const shims = Array.isArray(current.compatibilityShims) ? current.compatibilityShims : [];
        const overrides = Array.isArray(current.userOverrides) ? current.userOverrides : [];
        const decisions = Array.isArray(current.recentDecisions) ? current.recentDecisions.slice(-12).reverse() : [];
        const selected = syncFilter(pipelines, document.getElementById('capviz-filter')?.value || '');
        const visiblePipelines = selected ? pipelines.filter(p => p.name === selected) : pipelines;
        const summary = [
            summaryPill('Pipelines', pipelines.length, 'ok'),
            summaryPill('Decisions', decisions.length),
            summaryPill('Conflicts', conflicts.length, conflicts.length ? 'warn' : 'ok'),
            summaryPill('Missing', missing.length, missing.length ? 'warn' : 'ok'),
            summaryPill('Shims', shims.length, shims.length ? 'warn' : 'ok'),
            summaryPill('Overrides', overrides.length),
        ].join('');
        root.innerHTML = `<div class="flex flex-wrap gap-2 text-xs">${summary}</div>
            <div class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
                <div class="space-y-4">${visiblePipelines.length ? visiblePipelines.map(renderPipeline).join('') : '<section class="rounded-lg border border-gray-800 bg-dark-800/45 p-4 text-sm text-gray-600">No active capability pipelines.</section>'}</div>
                <div class="space-y-4">
                    ${renderList('Recent Decisions', decisions, renderDecision, 'No recent decisions')}
                    ${renderList('Missing Providers', missing, renderKeyValue, 'No missing providers')}
                    ${renderList('Compatibility Shims', shims, renderKeyValue, 'No compatibility shims')}
                    ${renderList('User Overrides', overrides, renderKeyValue, 'No user overrides')}
                </div>
            </div>`;
        if (status) status.textContent = current.resolvedAt ? `Last refresh ${current.resolvedAt}` : `Last refresh ${new Date().toLocaleTimeString()}`;
    }

    function queueRender() {
        if (refreshQueued) return;
        refreshQueued = true;
        const schedule = window.requestAnimationFrame || ((fn) => setTimeout(fn, 0));
        schedule(() => {
            refreshQueued = false;
            render();
        });
    }

    async function copySnapshot() {
        const status = document.getElementById('capviz-status');
        const current = lastSnapshot || snapshot();
        if (!current) return;
        try {
            await navigator.clipboard.writeText(JSON.stringify(current, null, 2));
            if (status) status.textContent = 'Snapshot copied';
        } catch (err) {
            if (status) status.textContent = err && err.message ? err.message : 'Copy failed';
        }
    }

    function wireEvents() {
        if (window.slopsmith && typeof window.slopsmith.on === 'function') {
            window.slopsmith.on('capability:event', event => {
                const detail = event && event.detail ? event.detail : {};
                if (detail.capability === 'diagnostics' && detail.event === 'pipeline.resolved') queueRender();
            });
        }
        window.addEventListener('slopsmith:capability:event', event => {
            const detail = event && event.detail ? event.detail : {};
            if (detail.capability === 'diagnostics' && detail.event === 'pipeline.resolved') queueRender();
        });
    }

    window.capVizRender = render;
    window.capVizCopySnapshot = copySnapshot;
    wireEvents();
    setTimeout(render, 0);
})();