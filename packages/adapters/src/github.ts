import { execFileSync } from 'node:child_process';
import { GitHubSummarySchema, type WrappedPayload } from '@ai-wrapped/core';

const query = `query($from:DateTime!,$to:DateTime!){viewer{login contributionsCollection(from:$from,to:$to){totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
/** gh handles authentication. Tokens and repository names never enter the export. */
export function extractGitHub(year: number, run: (args: string[]) => string = args => execFileSync('gh', args, { encoding:'utf8', timeout:30000, maxBuffer:4*1024*1024, stdio:['ignore','pipe','pipe'] })): NonNullable<WrappedPayload['github']> {
  if (!Number.isInteger(year) || year < 2000 || year > new Date().getFullYear()) throw new Error('GitHub requiere un año válido que no sea futuro.');
  const from = `${year}-01-01T00:00:00Z`;
  const to = new Date(Math.min(Date.now(),Date.parse(`${year}-12-31T23:59:59Z`))).toISOString();
  try {
    const data = JSON.parse(run(['api','graphql','-f',`query=${query}`,'-f',`from=${from}`,'-f',`to=${to}`]));
    if (data.errors?.length) throw new Error('GraphQL error');
    const viewer=data.data.viewer, c=viewer.contributionsCollection;
    const activeDates = c.contributionCalendar.weeks.flatMap((w:any)=>w.contributionDays).filter((d:any)=>d.contributionCount>0).map((d:any)=>d.date as string);
    return GitHubSummarySchema.parse({login:viewer.login,year,fetchedAt:new Date().toISOString(),mode:'full',totalContributions:c.contributionCalendar.totalContributions,commits:c.totalCommitContributions,pullRequests:c.totalPullRequestContributions,issues:c.totalIssueContributions,reviews:c.totalPullRequestReviewContributions,restrictedContributions:c.restrictedContributionsCount,activeDays:activeDates.length,activeDates});
  } catch {
    throw new Error('No se pudo leer GitHub. Comprueba que gh esté instalado, ejecuta gh auth status y vuelve a intentarlo con --github. No se exportaron credenciales.');
  }
}
