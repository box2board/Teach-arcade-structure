import 'server-only';

export function previewLinkOrigin() {
  if (process.env.VERCEL_ENV !== 'preview' ||
      process.env.VERCEL_GIT_COMMIT_REF !== 'prototype/public-feature-blockers') return null;
  const origin = process.env.DEVHQ_PREVIEW_SIGN_IN_ORIGIN;
  return /^https:\/\/teach-arcade-development-[a-z0-9-]+-ash-christies-projects\.vercel\.app$/.test(origin ?? '')
    ? origin : null;
}
