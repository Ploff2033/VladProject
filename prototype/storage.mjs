import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const SESSION_MS = 30 * 60 * 1000;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'];
export const PLACEMENTS = ['header', 'hero', 'footer', 'quiz-start', 'quiz-complete'];
export const LEAD_STATUSES = ['new', 'unreachable', 'pending', 'eligible', 'ineligible'];

function cleanAttribution(utm) {
  const result = {};
  for (const key of UTM_KEYS) {
    const value = typeof utm?.[key] === 'string' ? utm[key].trim().slice(0, 100) : '';
    if (value && /^[\p{L}\p{M}\p{N} _./:+-]+$/u.test(value) && !/\d(?:[ ().+-]*\d){9}/.test(value)) {
      result[key] = value;
    }
  }
  return JSON.stringify(result);
}

export function openStorage(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY, created_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL, utm TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clicks (
      visit_id TEXT NOT NULL REFERENCES visits(id), placement TEXT NOT NULL,
      PRIMARY KEY (visit_id, placement)
    );
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY, visit_id TEXT NOT NULL REFERENCES visits(id),
      created_at INTEGER NOT NULL, phone TEXT NOT NULL, name TEXT NOT NULL,
      consent_version TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new'
    );
    CREATE TABLE IF NOT EXISTS telegram_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      bot_token TEXT NOT NULL, chat_id TEXT NOT NULL, enabled INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS telegram_outbox (
      lead_id TEXT PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
      chat_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at INTEGER, sent_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS telegram_poll (
      bot_id TEXT PRIMARY KEY, next_offset INTEGER NOT NULL DEFAULT 0,
      offset_updated_at INTEGER NOT NULL DEFAULT 0,
      owner TEXT NOT NULL, lease_until INTEGER NOT NULL
    );
    CREATE TRIGGER IF NOT EXISTS queue_telegram_notification
    AFTER INSERT ON leads
    BEGIN
      INSERT INTO telegram_outbox (lead_id, chat_id, next_attempt_at)
      SELECT NEW.id, chat_id, NEW.created_at FROM telegram_settings WHERE enabled = 1;
    END;
    CREATE INDEX IF NOT EXISTS telegram_due ON telegram_outbox(chat_id, next_attempt_at);
    CREATE INDEX IF NOT EXISTS visits_by_date ON visits(created_at);
    CREATE INDEX IF NOT EXISTS leads_by_visit ON leads(visit_id);
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('PRAGMA table_info(leads)').all().some(column => column.name === 'quiz_answers')) {
      db.exec("ALTER TABLE leads ADD COLUMN quiz_answers TEXT NOT NULL DEFAULT '{}'");
    }
    if (!db.prepare('PRAGMA table_info(visits)').all().some(column => column.name === 'funnel')) {
      db.exec("ALTER TABLE visits ADD COLUMN funnel TEXT NOT NULL DEFAULT 'mortgage'");
    }
    if (!db.prepare('PRAGMA table_info(telegram_settings)').all().some(column => column.name === 'stats_chat_id')) {
      db.exec("ALTER TABLE telegram_settings ADD COLUMN stats_chat_id TEXT NOT NULL DEFAULT ''");
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }

  const findVisit = db.prepare('SELECT last_seen_at FROM visits WHERE id = ? AND funnel = ?');
  const touchVisit = db.prepare('UPDATE visits SET last_seen_at = ? WHERE id = ?');
  const addVisit = db.prepare('INSERT INTO visits (id, created_at, last_seen_at, utm, funnel) VALUES (?, ?, ?, ?, ?)');
  const addClick = db.prepare('INSERT OR IGNORE INTO clicks VALUES (?, ?)');
  const findLead = db.prepare('SELECT 1 FROM leads WHERE id = ?');
  const addLead = db.prepare(`
    INSERT INTO leads (id, visit_id, created_at, phone, name, consent_version, quiz_answers)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING
  `);
  const updateStatus = db.prepare('UPDATE leads SET status = ? WHERE id = ?');
  const getTelegram = db.prepare(`
    SELECT bot_token AS botToken, chat_id AS chatId, stats_chat_id AS statsChatId, enabled
    FROM telegram_settings WHERE id = 1
  `);
  const saveTelegram = db.prepare(`
    INSERT INTO telegram_settings (id, bot_token, chat_id, stats_chat_id, enabled) VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET bot_token = excluded.bot_token, chat_id = excluded.chat_id,
      stats_chat_id = excluded.stats_chat_id, enabled = excluded.enabled
  `);
  const deliveryCounts = db.prepare(`
    SELECT COUNT(CASE WHEN next_attempt_at IS NOT NULL THEN 1 END) AS pending,
      COUNT(CASE WHEN next_attempt_at IS NULL AND sent_at IS NULL THEN 1 END) AS failed
    FROM telegram_outbox WHERE chat_id = ?
  `);
  const claimDelivery = db.prepare(`
    UPDATE telegram_outbox SET attempts = attempts + 1, next_attempt_at = ?
    WHERE lead_id = (
      SELECT lead_id FROM telegram_outbox
      WHERE chat_id = ? AND next_attempt_at <= ? ORDER BY next_attempt_at, lead_id LIMIT 1
    ) RETURNING lead_id AS leadId, attempts
  `);
  const settleDelivery = db.prepare(`
    UPDATE telegram_outbox SET next_attempt_at = ?, sent_at = ? WHERE lead_id = ? AND attempts = ?
  `);
  const telegramLeadContact = db.prepare('SELECT name, phone FROM leads WHERE id = ? AND consent_version = ?');
  const claimPoll = db.prepare(`
    INSERT INTO telegram_poll (bot_id, owner, lease_until) VALUES (?, ?, ?)
    ON CONFLICT(bot_id) DO UPDATE SET owner = excluded.owner, lease_until = excluded.lease_until
    WHERE telegram_poll.lease_until <= ?
    RETURNING next_offset AS offset, offset_updated_at AS updatedAt
  `);
  const advancePoll = db.prepare(`
    UPDATE telegram_poll SET next_offset = ?, offset_updated_at = ? WHERE bot_id = ? AND owner = ?
  `);
  const releasePoll = db.prepare('UPDATE telegram_poll SET lease_until = 0 WHERE bot_id = ? AND owner = ?');
  const visitCounts = db.prepare(`
    SELECT COUNT(*) AS visits,
      COUNT(CASE WHEN EXISTS (SELECT 1 FROM clicks WHERE visit_id = visits.id AND placement IN ('header', 'hero', 'footer')) THEN 1 END) AS clicked,
      COUNT(CASE WHEN EXISTS (SELECT 1 FROM leads WHERE visit_id = visits.id) THEN 1 END) AS converted
    FROM visits WHERE created_at >= ? AND (? IS NULL OR funnel = ?)
  `);
  const campaigns = db.prepare(`
    SELECT utm, COUNT(*) AS visits,
      COUNT(CASE WHEN EXISTS (SELECT 1 FROM leads WHERE visit_id = visits.id) THEN 1 END) AS converted
    FROM visits WHERE created_at >= ? AND (? IS NULL OR funnel = ?)
    GROUP BY utm ORDER BY visits DESC, utm
  `);
  const clicks = db.prepare(`
    SELECT placement, COUNT(*) AS visits FROM clicks
    JOIN visits ON visits.id = clicks.visit_id
    WHERE visits.created_at >= ? AND (? IS NULL OR visits.funnel = ?) GROUP BY placement
  `);
  const leadCounts = db.prepare(`
    SELECT COUNT(*) AS total,
      COUNT(CASE WHEN status IN ('pending', 'eligible', 'ineligible') THEN 1 END) AS reached,
      COUNT(CASE WHEN status IN ('eligible', 'ineligible') THEN 1 END) AS evaluated,
      COUNT(CASE WHEN status = 'eligible' THEN 1 END) AS eligible
    FROM leads JOIN visits ON visits.id = leads.visit_id
    WHERE visits.created_at >= ? AND (? IS NULL OR visits.funnel = ?)
  `);
  const listLeads = db.prepare(`
    SELECT leads.id, leads.created_at AS createdAt, phone, name, status, utm, funnel, quiz_answers AS quiz
    FROM leads JOIN visits ON visits.id = leads.visit_id
    WHERE visits.created_at >= ? AND (? IS NULL OR visits.funnel = ?) ORDER BY leads.created_at DESC LIMIT 100
  `);

  function summary(filters) {
    return { ...visitCounts.get(...filters), leads: leadCounts.get(...filters) };
  }

  return {
    visit(previousId, utm, funnel) {
      const now = Date.now();
      const previous = previousId && findVisit.get(previousId, funnel);
      if (previous && now - previous.last_seen_at < SESSION_MS) {
        touchVisit.run(now, previousId);
        return previousId;
      }
      const id = randomUUID();
      addVisit.run(id, now, now, cleanAttribution(utm), funnel);
      return id;
    },
    click(visitId, placement) {
      addClick.run(visitId, placement);
    },
    hasLead(id) {
      return Boolean(findLead.get(id));
    },
    lead({ id, visitId, phone, name, consentVersion, quiz }) {
      return addLead.run(id, visitId, Date.now(), phone, name, consentVersion, JSON.stringify(quiz)).changes === 1;
    },
    setStatus(id, status) {
      return updateStatus.run(status, id).changes === 1;
    },
    telegramSettings() {
      return getTelegram.get() ?? { botToken: '', chatId: '', statsChatId: '', enabled: 0 };
    },
    saveTelegramSettings({ botToken, chatId, statsChatId, enabled }) {
      saveTelegram.run(botToken, chatId, statsChatId, Number(enabled));
    },
    telegramDeliveryCounts(chatId) {
      return deliveryCounts.get(chatId);
    },
    claimTelegramDelivery(chatId) {
      const now = Date.now();
      return claimDelivery.get(now + 30_000, chatId, now);
    },
    telegramLeadContact(leadId, consentVersion) {
      return telegramLeadContact.get(leadId, consentVersion);
    },
    settleTelegramDelivery({ leadId, attempts }, sentAt, nextAttemptAt) {
      settleDelivery.run(nextAttemptAt, sentAt, leadId, attempts);
    },
    claimTelegramPoll(botId, owner, leaseUntil, now) {
      return claimPoll.get(botId, owner, leaseUntil, now);
    },
    advanceTelegramPoll(botId, owner, offset) {
      advancePoll.run(offset, Date.now(), botId, owner);
    },
    releaseTelegramPoll(botId, owner) {
      releasePoll.run(botId, owner);
    },
    metricsSummary(days) {
      const since = days ? Date.now() - days * 86_400_000 : 0;
      return {
        total: summary([since, null, null]),
        general: summary([since, 'general', 'general']),
        mortgage: summary([since, 'mortgage', 'mortgage']),
      };
    },
    metrics(days, funnel = null) {
      const since = days ? Date.now() - days * 86_400_000 : 0;
      const filters = [since, funnel, funnel];
      const parseUtm = row => ({ ...row, utm: JSON.parse(row.utm) });
      return {
        ...summary(filters),
        campaigns: campaigns.all(...filters).map(parseUtm),
        placements: clicks.all(...filters),
        recentLeads: listLeads.all(...filters).map(row => ({ ...parseUtm(row), quiz: JSON.parse(row.quiz) })),
      };
    },
    close() {
      db.close();
    },
  };
}
