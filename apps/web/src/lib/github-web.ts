import { GitHubSummarySchema, type WrappedPayload } from '@ai-wrapped/core';

export type GitHubSummary = NonNullable<WrappedPayload['github']>;

export const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export function parsePublicContributionsHtml(html: string, login: string, year: number): GitHubSummary {
  if (!html.includes('ContributionCalendar') && !html.includes('js-yearly-contributions')) {
    throw new Error('No se encontró el calendario de contribuciones públicas para ese usuario.');
  }

  const headingMatch = html.match(/id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/i);
  const countText = headingMatch?.[1]?.replace(/<[^>]+>/g, ' ').trim() || '';
  const numMatch = countText.match(/([\d,.\s]+)\s+contribution/i);
  const totalContributions = numMatch ? Number(numMatch[1].replace(/[^\d]/g, '')) || 0 : 0;

  const activeDaySet = new Set<string>();
  const dayCells = html.match(/<td\b[^>]*ContributionCalendar-day[^>]*>/gi) || [];
  for (const tag of dayCells) {
    const dateMatch = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/i);
    const levelMatch = tag.match(/data-level="([1-4])"/i);
    if (dateMatch && levelMatch && dateMatch[1].startsWith(`${year}-`)) {
      activeDaySet.add(dateMatch[1]);
    }
  }

  const activeDates = [...activeDaySet].sort();

  return GitHubSummarySchema.parse({
    login,
    year,
    fetchedAt: new Date().toISOString(),
    mode: 'public',
    totalContributions,
    commits: 0,
    pullRequests: 0,
    issues: 0,
    reviews: 0,
    activeDays: activeDates.length,
    activeDates,
    restrictedContributions: 0,
  });
}

const GRAPHQL_QUERY = `query($from:DateTime!,$to:DateTime!){viewer{login contributionsCollection(from:$from,to:$to){totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;

/** Runs directly in the browser so personal tokens never touch our server. */
export async function fetchGitHubWithTokenInBrowser(token: string, year: number): Promise<GitHubSummary> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Pega un token válido de GitHub.');
  const nowYear = new Date().getFullYear();
  if (!Number.isInteger(year) || year < 2000 || year > nowYear) {
    throw new Error('GitHub requiere un año válido que no sea futuro.');
  }
  const from = `${year}-01-01T00:00:00Z`;
  const to = new Date(Math.min(Date.now(), Date.parse(`${year}-12-31T23:59:59Z`))).toISOString();

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { from, to } }),
  });

  if (!res.ok) {
    throw new Error(res.status === 401 ? 'Token de GitHub inválido o expirado.' : `Error de GitHub (${res.status}).`);
  }

  const data = await res.json();
  if (data.errors?.length || !data.data?.viewer) {
    throw new Error('No se pudo leer GitHub con ese token. Comprueba permisos (read:user).');
  }
  const viewer = data.data.viewer;
  const c = viewer.contributionsCollection;
  const activeDates: string[] = (c.contributionCalendar.weeks || [])
    .flatMap((w: { contributionDays?: Array<{ date?: string; contributionCount?: number }> }) => w.contributionDays || [])
    .filter((d: { date?: string; contributionCount?: number }) => (d.contributionCount || 0) > 0 && Boolean(d.date))
    .map((d: { date?: string }) => d.date as string);

  return GitHubSummarySchema.parse({
    login: viewer.login,
    year,
    fetchedAt: new Date().toISOString(),
    mode: 'full',
    totalContributions: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    pullRequests: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    reviews: c.totalPullRequestReviewContributions,
    restrictedContributions: c.restrictedContributionsCount,
    activeDays: activeDates.length,
    activeDates,
  });
}
