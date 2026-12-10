export function parsePullRequest(value) {
  try {
    const url = new URL(value);
    if (url.origin !== 'https://github.com' || url.username || url.password) return null;
    const [, owner, repository, number] =
      /^\/([a-z\d][a-z\d-]*)\/([a-z\d_.-]+)\/pull\/([1-9]\d{0,9})\/?$/i.exec(url.pathname) ?? [];
    if (!number) return null;
    const path = `/${owner}/${repository}`;
    return { path, number, url: `https://github.com${path}/pull/${number}` };
  } catch {
    return null;
  }
}

export function deliveryState(task, delivery) {
  if (task.status === 'draft' || task.status === 'complete') return { lane: 'other', label: task.status === 'draft' ? 'Draft' : 'Complete' };
  if (!task.pull_request_url) {
    return task.status === 'review'
      ? { lane: 'decision', label: 'Link your changes' }
      : { lane: 'working', label: task.status === 'ready' ? 'Ready to start' : 'In progress' };
  }
  if (!delivery || delivery.unavailable) return { lane: 'working', label: 'Preview status unavailable' };
  if (delivery.merged) return { lane: 'decision', label: 'Merged · confirm release' };
  if (delivery.closed) return { lane: 'decision', label: 'Changes closed' };
  if (delivery.previews.some(preview => preview.state === 'failed')) return { lane: 'decision', label: 'Preview build failed' };
  const ready = delivery.previews.some(preview => preview.state === 'ready');
  if (ready && task.reviewed_commit === delivery.commit) {
    if (task.test_decision === 'passed') return { lane: 'decision', label: 'Test passed' };
    if (task.test_decision === 'changes_requested') return { lane: 'working', label: 'Changes requested' };
  }
  if (ready) return { lane: 'testing', label: 'Preview ready' };
  return { lane: 'working', label: delivery.previews.length ? 'Preview building' : 'Waiting for a preview' };
}

export function isUuid(value) {
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
}
