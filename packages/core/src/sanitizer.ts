import type { WrappedPayload } from './schema.js';

export function sanitizeText(input: string): string {
  return String(input || '')
    .replace(/postgresql:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]')
    .replace(/mysql:\/\/[^\s'"]+/gi, 'mysql://[REDACTED]')
    .replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(
      /(sk-[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{10,}|gho_[A-Za-z0-9]{10,}|AIza[0-9A-Za-z\-_]{20,}|sb_[a-z]+_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*)/g,
      '[TOKEN_REDACTED]'
    )
    .replace(/(password|passwd|secret|api_key|apikey|token|contraseña)\s*[:=]\s*['"]?[^\s'"]{4,}['"]?/gi, '$1=[REDACTED]')
    .replace(/contrase[ñn]a\s*[:=]?\s*\S+/gi, 'contraseña=[REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_REDACTED]');
}

export function sanitizePayload(payload: WrappedPayload, anonymousMode = false, keepLocalEditorial = false): WrappedPayload {
  const cloned: WrappedPayload = JSON.parse(JSON.stringify(payload));
  cloned.hostUser = anonymousMode ? 'anon-builder' : sanitizeText(cloned.hostUser);

  if (!keepLocalEditorial) {
    delete cloned.editorial;
  } else if (cloned.editorial) {
    const redactEditorial = (text: string) => sanitizeText(text).replace(/\b(?:https?|ssh|file):\/\/[^\s]+/gi, '[ENLACE OMITIDO]');
    cloned.editorial.stories = cloned.editorial.stories?.flatMap(story => story ? [{
      ...story, title: redactEditorial(story.title), body: redactEditorial(story.body), caption: story.caption && redactEditorial(story.caption),
      roast: story.roast && Object.fromEntries(Object.entries(story.roast).flatMap(([level, text]) =>
        text ? [[level, redactEditorial(text)]] : [])),
    }] : []);
    for (const key of ['worst', 'best', 'funniest', 'closing'] as const) {
      const moment = cloned.editorial[key];
      if (moment) {
        moment.title = redactEditorial(moment.title);
        moment.summary = redactEditorial(moment.summary);
      }
    }
  }

  if (cloned.pro.linguistic.longestPrompt) {
    cloned.pro.linguistic.longestPrompt.snippet = sanitizeText(cloned.pro.linguistic.longestPrompt.snippet);
    if (anonymousMode) cloned.pro.linguistic.longestPrompt.title = 'Sesión privada';
  }
  if (cloned.pro.linguistic.earliestPrompt) {
    cloned.pro.linguistic.earliestPrompt.snippet = sanitizeText(cloned.pro.linguistic.earliestPrompt.snippet);
    if (anonymousMode) cloned.pro.linguistic.earliestPrompt.title = 'Sesión privada';
  }
  if (cloned.pro.linguistic.latestNightPrompt) {
    cloned.pro.linguistic.latestNightPrompt.snippet = sanitizeText(cloned.pro.linguistic.latestNightPrompt.snippet);
    if (anonymousMode) cloned.pro.linguistic.latestNightPrompt.title = 'Sesión privada';
  }

  cloned.pro.topConversationsBySteps = cloned.pro.topConversationsBySteps.map((c, idx) => ({
    ...c,
    id: anonymousMode ? `conv-${idx + 1}` : c.id,
    title: anonymousMode ? `Proyecto #${idx + 1} (${c.topic || 'General'})` : sanitizeText(c.title),
    displayTitle: anonymousMode ? `Proyecto #${idx + 1} (${c.topic || 'General'})` : sanitizeText(c.displayTitle || c.title),
  }));

  if (cloned.chaos) {
    cloned.chaos.worstConversations = cloned.chaos.worstConversations.map((c, idx) => ({
      ...c,
      id: anonymousMode ? `chaos-conv-${idx + 1}` : c.id,
      title: anonymousMode ? `Proyecto Caos #${idx + 1}` : sanitizeText(c.title),
    }));
    cloned.chaos.highlights = cloned.chaos.highlights.map(h => ({
      ...h,
      quote: sanitizeText(h.quote),
      context: anonymousMode ? 'Sesión local sanitizada' : sanitizeText(h.context),
    }));
    if (cloned.chaos.errorBurst) {
      cloned.chaos.errorBurst.title = anonymousMode ? 'Burst de errores 429' : sanitizeText(cloned.chaos.errorBurst.title);
      cloned.chaos.errorBurst.promptSequence = cloned.chaos.errorBurst.promptSequence.map(p => ({
        ...p,
        text: sanitizeText(p.text),
      }));
    }
    if (cloned.chaos.promptInvestigation) {
      const cleanSuspect = <T extends { quote: string; context: string; damageReport: string } | undefined>(s: T): T =>
        s
          ? {
              ...s,
              quote: sanitizeText(s.quote),
              context: anonymousMode ? 'Sesión local sanitizada' : sanitizeText(s.context),
              damageReport: sanitizeText(s.damageReport),
            }
          : s;
      const inv = cloned.chaos.promptInvestigation;
      cloned.chaos.promptInvestigation = {
        worst: cleanSuspect(inv.worst),
        funniest: cleanSuspect(inv.funniest),
        impatient: cleanSuspect(inv.impatient),
        weirdest: cleanSuspect(inv.weirdest),
        suspects: inv.suspects.map(item => cleanSuspect(item)!),
      };
    }
  }

  if (anonymousMode) {
    // Anonymity must remove free text, not only rename its surrounding context.
    cloned.pro.linguistic = { politeCount: 0, politePct: 0, questionCount: 0, questionPct: 0, starterPhrases: {}, topWords: [] };
    cloned.pro.skillsInstalled = [];
    cloned.pro.mcpServers = [];
    if (cloned.chaos) {
      cloned.chaos.highlights = [];
      cloned.chaos.errorBurst = null;
      cloned.chaos.promptInvestigation = { suspects: [] };
      cloned.chaos.catchphrases = cloned.chaos.catchphrases.filter(p => ['sigue', 'dale', 'ok', 'gracias', 'no funciona', 'otra vez', 'hazlo', 'continúa'].includes(p.label));
    }
    if (cloned.coverage) cloned.coverage.includesText = false;
  }
  return cloned;
}
