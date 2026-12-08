import {
  workflow,
  node,
  trigger,
  ifElse,
  switchCase,
  expr,
} from '@n8n/workflow-sdk';

const receiveEvent = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.1,
  config: {
    name: 'Receber evento da curadoria',
    parameters: {
      httpMethod: 'POST',
      path: 'notion-curated-jobs-events',
      authentication: 'none',
      responseMode: 'lastNode',
      responseData: 'firstEntryJson',
      options: { ignoreBots: false },
    },
  },
  output: [{ json: { body: { type: 'page.properties_updated', entity: { id: 'page-id' }, data: { parent: { data_source_id: 'f40df86d-dfc7-4fce-bcbd-dd1ff8b47ab0' } } }, headers: {}, params: {}, query: {} } }],
});

const classifyEvent = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Classificar evento',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `function normalizeId(value) {
  return String(value || '').replace(/-/g, '').toLowerCase();
}

const raw = items[0]?.json ?? {};
const body = raw.body && typeof raw.body === 'object' ? raw.body : raw;
const curatedSources = new Set([
  'f40df86ddfc74fcebcbddd1ff8b47ab0',
  '875a7396c095474c9a45d8543ee03fdb',
]);

if (body.verification_token) {
  return [{ json: { route: 'verification', verificationToken: String(body.verification_token) } }];
}

const parent = body.data?.parent ?? {};
const sourceId = normalizeId(parent.data_source_id || parent.database_id || parent.id);
const pageId = body.entity?.id ? String(body.entity.id) : '';
const eventType = body.type ? String(body.type) : '';
const isPageEvent = eventType === 'page.created' || eventType === 'page.properties_updated';

if (isPageEvent && pageId && curatedSources.has(sourceId)) {
  return [{ json: { route: 'publish', pageId, eventType } }];
}

return [{ json: { route: 'ignore', eventType: eventType || null, pageId: pageId || null, sourceId: sourceId || null } }];`,
    },
  },
  output: [{ json: { route: 'publish', pageId: 'page-id', eventType: 'page.properties_updated' } }],
});

const routeEvent = switchCase({
  version: 3.4,
  config: {
    name: 'Encaminhar evento',
    parameters: {
      mode: 'rules',
      rules: {
        values: [
          {
            renameOutput: true,
            outputKey: 'verification',
            conditions: {
              options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
              conditions: [{ leftValue: expr('{{ $json.route }}'), rightValue: 'verification', operator: { type: 'string', operation: 'equals' } }],
              combinator: 'and',
            },
          },
          {
            renameOutput: true,
            outputKey: 'publish',
            conditions: {
              options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
              conditions: [{ leftValue: expr('{{ $json.route }}'), rightValue: 'publish', operator: { type: 'string', operation: 'equals' } }],
              combinator: 'and',
            },
          },
        ],
      },
      options: { fallbackOutput: 'extra', renameFallbackOutput: 'Ignorar' },
    },
  },
  output: [{ json: { route: 'publish', pageId: 'page-id' } }],
});

const returnVerification = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Devolver verificacao',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const row = items[0]?.json ?? {};
return [{ json: { status: 'verification_token_received', verification_token: row.verificationToken || null } }];`,
    },
  },
  output: [{ json: { status: 'verification_token_received', verification_token: 'token' } }],
});

const readPage = node({
  type: 'n8n-nodes-base.notion',
  version: 3,
  config: {
    name: 'Ler vaga',
    credentials: { notionApi: { id: 'n2gDa4bB27VwiOQ2', name: 'Notion account' } },
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 500,
    parameters: {
      resource: 'databasePage',
      operation: 'get',
      authentication: 'apiKey',
      pageId: { __rl: true, mode: 'id', value: expr('{{ $json.pageId }}') },
      simple: false,
    },
  },
  output: [{ json: { id: 'page-id', properties: { Empresa: { title: [{ plain_text: 'Empresa' }] } } } }],
});

const prepareJob = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Preparar vaga',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `function textList(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map((part) => part?.plain_text || part?.name || textList(part)).filter(Boolean).join('').trim();
  if (typeof value === 'object') {
    if (value.plain_text) return String(value.plain_text).trim();
    if (value.name) return String(value.name).trim();
  }
  return String(value).trim();
}

function readTitle(property) {
  if (!property) return '';
  if (typeof property === 'string') return property.trim();
  return textList(property.title) || textList(property.rich_text);
}

function readSelect(property) {
  if (!property) return '';
  if (typeof property === 'string') return property.trim();
  if (property.select?.name) return String(property.select.name).trim();
  if (property.status?.name) return String(property.status.name).trim();
  if (property.name) return String(property.name).trim();
  return textList(property.rich_text);
}

function readMulti(property) {
  if (!property) return '';
  if (typeof property === 'string') return property.trim();
  if (Array.isArray(property)) return property.map((item) => item?.name || textList(item)).filter(Boolean).join(', ');
  if (Array.isArray(property.multi_select)) return property.multi_select.map((item) => item.name).filter(Boolean).join(', ');
  return readSelect(property);
}

function readUrl(property) {
  if (!property) return '';
  if (typeof property === 'string') return property.trim();
  return String(property.url || property.formula?.string || textList(property.rich_text) || '').trim();
}

function readTime(property, fallback) {
  if (typeof property === 'string' && property) return property;
  if (property?.created_time) return property.created_time;
  if (property?.date?.start) return property.date.start;
  return fallback || null;
}

function normalizeUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  try {
    const parsed = new URL(url);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((key) => parsed.searchParams.delete(key));
    parsed.hash = '';
    let out = parsed.toString();
    if (out.endsWith('/')) out = out.slice(0, -1);
    return out;
  } catch (error) {
    return url;
  }
}

function stripDiacritics(value) {
  return String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
}

function mapWorkModel(raw) {
  const label = stripDiacritics(raw).toLowerCase();
  if (!label) return null;
  if (label === 'nao informado' || label === 'unknown') return 'unknown';
  if (label === 'remoto' || label === 'remote') return 'remote';
  if (label.startsWith('hibrid') || label === 'hybrid') return 'hybrid';
  if (label === 'presencial' || label === 'onsite') return 'onsite';
  return null;
}

const row = items[0]?.json ?? {};
const properties = row.properties ?? {};
const company = readTitle(properties.Empresa) || textList(row.property_empresa) || textList(row.Empresa) || textList(row.name);
const title = readSelect(properties['Função']) || textList(row.property_fun_o) || textList(row['Função']);
const url = normalizeUrl(readUrl(properties['Link da vaga/empresa']) || row.property_link_da_vaga_empresa || row['Link da vaga/empresa']);
const archived = row.archived === true || row.in_trash === true;
let skipReason = null;
if (archived) skipReason = 'archived';
else if (!company) skipReason = 'missing_company';
else if (!title) skipReason = 'missing_title';
else if (!url) skipReason = 'missing_url';

const deadlineRaw = properties['Inscrições até'] || properties['Inscrições aberta até'];
const deadlineValue = deadlineRaw?.date?.start || deadlineRaw?.start || row.property_inscri_es_at || row.property_inscri_es_aberta_at || null;
if (!skipReason && deadlineValue) {
  const deadline = new Date(deadlineValue);
  if (!Number.isNaN(deadline.getTime()) && deadline.getTime() < Date.now()) skipReason = 'deadline_passed';
}

const workModel = mapWorkModel(readSelect(properties.Formato) || textList(row.property_formato) || textList(row.Formato));
const description = textList(properties['Descrição']?.rich_text) || textList(row.property_descri_o) || textList(row['Descrição']) || null;
const location = readMulti(properties['Localização']) || textList(row.property_localiza_o) || textList(row['Localização']) || null;
const publishedAt = readTime(properties['Data da inclusão'], row.created_time || row.createdTime || null);

return [{
  json: {
    source: 'VagasUX',
    source_job_id: String(row.id || ''),
    company,
    title,
    description: description || null,
    url,
    location: location || null,
    work_model: workModel,
    published_at: publishedAt,
    skip: Boolean(skipReason),
    skip_reason: skipReason,
  },
}];`,
    },
  },
  output: [{ json: { source: 'VagasUX', source_job_id: 'page-id', company: 'Empresa', title: 'Produto', description: null, url: 'https://example.com/vaga', location: 'SP', work_model: 'remote', published_at: '2026-12-08T00:00:00.000Z', skip: false, skip_reason: null } }],
});

const jobIsComplete = ifElse({
  version: 2.3,
  config: {
    name: 'Vaga completa',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [{
          id: 'ready',
          leftValue: expr('{{ $json.skip }}'),
          rightValue: '',
          operator: { type: 'boolean', operation: 'false', singleValue: true },
        }],
        combinator: 'and',
      },
    },
  },
  output: [{ json: { skip: false, source: 'VagasUX', source_job_id: 'page-id', company: 'Empresa', title: 'Produto', url: 'https://example.com/vaga' } }],
});

const publishJob = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Publicar vaga',
    credentials: { supabaseApi: { id: '8toznvZZsRHqeeOs', name: 'Supabase account' } },
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 2000,
    parameters: {
      method: 'POST',
      url: 'https://xbvspzwjjjtkvecseoog.supabase.co/rest/v1/rpc/upsert_collector_jobs_batch',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'supabaseApi',
      sendHeaders: true,
      headerParameters: {
        parameters: [{ name: 'Content-Type', value: 'application/json' }],
      },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ p_jobs: [{ source: $json.source, source_job_id: $json.source_job_id, company: $json.company, title: $json.title, description: $json.description, url: $json.url, location: $json.location, published_at: $json.published_at, work_model: $json.work_model }] }) }}'),
      options: { timeout: 30000 },
    },
  },
  output: [{ json: { total: 1, ok: 1, failed: 0, results: [], errors: [] } }],
});

const confirmPublish = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Confirmar publicacao',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const payload = items[0]?.json ?? {};
if (Number(payload.failed || 0) > 0) {
  throw new Error('Falha ao publicar a vaga da curadoria.');
}
return [{ json: { status: 'published', batch: payload } }];`,
    },
  },
  output: [{ json: { status: 'published', batch: { total: 1, ok: 1, failed: 0 } } }],
});

const waitForFields = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Registrar espera',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const row = items[0]?.json ?? {};
return [{ json: { status: 'waiting', reason: row.skip_reason || 'incomplete', pageId: row.source_job_id || null } }];`,
    },
  },
  output: [{ json: { status: 'waiting', reason: 'missing_url', pageId: 'page-id' } }],
});

const ignoreEvent = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Ignorar evento',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const row = items[0]?.json ?? {};
return [{ json: { status: 'ignored', eventType: row.eventType || null, pageId: row.pageId || null } }];`,
    },
  },
  output: [{ json: { status: 'ignored', eventType: null, pageId: null } }],
});

export default workflow('curated-jobs-webhook', 'Publicar curadoria de vagas iniciantes')
  .add(receiveEvent)
  .to(classifyEvent)
  .to(routeEvent
    .onCase(0, returnVerification)
    .onCase(1, readPage.to(prepareJob).to(jobIsComplete.onTrue(publishJob.to(confirmPublish)).onFalse(waitForFields)))
    .onCase(2, ignoreEvent));
