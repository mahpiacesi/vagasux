# Collector VagasUX (curadoria Notion)

Ingestão da base **Vagas para iniciantes** no Notion para o Supabase.

## Fonte

| Campo | Valor |
|-------|-------|
| `source` | `VagasUX` |
| Notion database (page) | `875a7396-c095-474c-9a45-d8543ee03fdb` |
| Notion data source | `f40df86d-dfc7-4fce-bcbd-dd1ff8b47ab0` |
| Workflow n8n | **Collector VagasUX** (tag VagasUX) |

## Mapeamento Notion → contrato

| Notion | Supabase |
|--------|----------|
| `page.id` | `source_job_id` |
| `Empresa` | `company` |
| `Função` | `title` |
| `Descrição` | `description` |
| `Link da vaga/empresa` | `url` (normalizada, sem UTM) |
| `Localização` | `location` (só geografia: SP e região, Exterior…) |
| `Formato` | `work_model` (`Remoto`→`remote`, `Híbrido`→`hybrid`, `Presencial`→`onsite`, `Não informado`→`unknown`) |
| `Data da inclusão` | `published_at` |

## Dedup cross-source

O collector usa `upsert_collector_jobs_batch`, que internamente chama `upsert_collector_job` para cada vaga:

- **`source_job_id`** = ID da page no Notion (re-sync da curadoria)
- **`url`** = link de candidatura → dedup com Gupy/Remotar/Greenhouse
- Se o mesmo anúncio da Gupy já existir (id no link, ou a mesma URL) e estiver publicado → `curated_existing`: marca `curated` e `also_on_board` na linha do coletor, aponta `merged_into` na linha extra e não cria outra vaga. A curadoria mostra o selo "Também no mural".
- Se a URL já existir e a vaga estiver expirada porque o link fechou → mantém expirada. Não reabre.
- Se for vaga exclusiva da curadoria → insert com `source = 'VagasUX'` e `curated = true`

Falhas individuais dentro do batch **não abortam** o restante; o RPC devolve `{ total, ok, failed, errors }`.

## Pipeline no n8n

```
Notion → Map → Filter → Build upsert batch → Upsert jobs batch (1 RPC) → Summarize batch
```

- Timeout do HTTP: **120s** (antes 30s por vaga)
- Node `Upsert jobs batch` com `onError: continueRegularOutput`

## Filtros no collector

Linhas ignoradas (`skip = true`):

- sem `Empresa`, `Função` ou `Link da vaga/empresa`
- `Inscrições aberta até` no passado (quando preenchido)

## Setup n8n (obrigatório)

1. Em [notion.so/my-integrations](https://www.notion.so/my-integrations), crie uma **internal integration** (ex.: `VagasUX Collector`).
2. Compartilhe a base **Vagas para iniciantes** com a integration (⋯ → Connections).
3. No n8n: **Credentials → Notion API** → cole o token (`secret_...`).
4. No workflow **Collector VagasUX**, associe a credencial no node **Fetch curated jobs**.
5. Publique o workflow e rode manualmente ou via **Scheduler**.

## Webhook

A assinatura do Notion que já está ativa manda os avisos da base **Vagas para iniciantes** para o fluxo **Receber eventos do Notion — voluntários** (`k6A0KsNveh4ponsn`), na URL `https://n8n-lws1.srv1866525.hstgr.cloud/webhook/notion-volunteers-events`.

Esse fluxo publica a vaga quando o aviso é `page.created` ou `page.properties_updated` dessa base. Linha sem empresa, função ou link fica de espera até o próximo aviso. Prazo vencido usa o campo `Inscrições até`. A coleta das 8h continua como reserva.

Não é preciso criar outra assinatura. O fluxo separado **Publicar curadoria de vagas iniciantes** (`eXJOYtAvUeOVInbx`) faz a mesma gravação se um aviso chegar em `https://n8n-lws1.srv1866525.hstgr.cloud/webhook/notion-curated-jobs-events`.

## Scheduler

Ordem diária: Greenhouse + Gupy → Remotar → **VagasUX** → Parceiros → expire >60d → enrichment.

Se VagasUX, Parceiros ou Enrichment falharem, o Scheduler **continua** (`onError: continueRegularOutput` nos nodes de sub-workflow).
