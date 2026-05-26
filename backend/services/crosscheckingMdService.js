import OpenAI from 'openai';
import logger from '../utils/logger.js';
import pdfTextExtractorService from './pdfTextExtractorService.js';
import { readAssistantSettings } from './assistantSettingsService.js';
import { readAssistantInstruction } from './assistantInstructionService.js';
import { formatMdServiceCatalogForPrompt, readMdServiceCatalogCached } from './mdServiceCatalogService.js';

const MAX_TEXT_CHARS_FOR_ASSISTANT = 80000;
const SEGMENTED_MD_PROMPT_VERSION = 'md-labor-pricing-v2';
const MD_LABOR_INSTRUCTION_NAME = 'crosschecking-md-labor';

function truncateForAssistant(value, maxChars = MAX_TEXT_CHARS_FOR_ASSISTANT) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[Texto truncado automaticamente para caber no contexto do assistente.]`;
}

function resolveAssistantText(message) {
  const parts = Array.isArray(message?.content) ? message.content : [];
  const textParts = parts.filter((part) => part?.type === 'text');
  if (!textParts.length) return '';
  return textParts
    .map((part) => String(part?.text?.value || '').trim())
    .filter(Boolean)
    .join('\n\n')
    .trim();
}

function resolveChatCompletionText(response) {
  const message = response?.choices?.[0]?.message;
  if (!message) return '';
  if (typeof message.content === 'string') return message.content.trim();
  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (typeof part === 'string') return part.trim();
        if (part?.type === 'text') return String(part?.text || '').trim();
        return '';
      })
      .filter(Boolean)
      .join('\n\n')
      .trim();
  }
  return '';
}

function parseJsonObjectSafe(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) return null;

  const candidates = [raw];
  if (raw.startsWith('```')) {
    candidates.push(
      raw
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim()
    );
  }

  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1).trim());
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch (_) {
      // Try next candidate.
    }
  }

  return null;
}

function buildAssistantSchemaShape(settings) {
  const md = settings?.md || {};
  const briefingKey = String(md.briefingKey || 'briefing').trim() || 'briefing';
  const responseField = String(md.responseField || 'resposta').trim() || 'resposta';
  const statusField = String(md.statusField || 'status').trim() || 'status';
  const items = Array.isArray(md.items) ? md.items : [];

  const shape = {
    [briefingKey]: '[breve resumo extraido do texto]',
  };

  items.forEach((item) => {
    const key = String(item?.key || '').trim();
    const group = String(item?.group || '').trim();
    if (!key) return;

    const target = group
      ? (shape[group] = shape[group] && typeof shape[group] === 'object' && !Array.isArray(shape[group]) ? shape[group] : {})
      : shape;

    target[key] = {
      [responseField]: '[resposta]',
      [statusField]: '"ok" ou "x"',
    };
  });

  return JSON.stringify(shape, null, 2);
}

function buildDynamicPrompt({ settings, businessTitle, client, originalName, extraction, textForAssistant }) {
  const md = settings?.md || {};
  const briefingKey = String(md.briefingKey || 'briefing').trim() || 'briefing';
  const responseField = String(md.responseField || 'resposta').trim() || 'resposta';
  const statusField = String(md.statusField || 'status').trim() || 'status';
  const statusValues = Array.isArray(md.statusValues) && md.statusValues.length ? md.statusValues : ['ok', 'x'];
  const items = Array.isArray(md.items) ? md.items : [];
  const schemaShape = buildAssistantSchemaShape(settings);

  const itemsList = items.map((item) => {
    const key = String(item?.key || '').trim();
    if (!key) return '';
    const label = String(item?.label || key).trim() || key;
    const group = String(item?.group || '').trim();
    return group
      ? `- ${group}.${key}: ${label}`
      : `- ${key}: ${label}`;
  }).filter(Boolean).join('\n');

  return [
    'Analise o texto do Memorial Descritivo (MD) e responda EXCLUSIVAMENTE com um JSON válido.',
    'Não inclua markdown, cercas de código ou qualquer texto antes/depois do JSON.',
    `O primeiro campo do JSON deve ser sempre "${briefingKey}".`,
    `Para cada item avaliado, retorne os campos "${responseField}" e "${statusField}".`,
    `Use apenas ${statusValues.map((value) => `"${value}"`).join(' ou ')} no campo "${statusField}".`,
    `Se algum item não for identificado, use "${responseField}": "Não encontrado" e "${statusField}": "x".`,
    'Mantenha a ordem dos campos conforme a lista de itens abaixo.',
    '',
    'Itens configurados para avaliação no MD:',
    itemsList || '- (nenhum item configurado)',
    '',
    'Estrutura JSON obrigatória (modelo):',
    schemaShape,
    '',
    `Negócio: ${String(businessTitle || 'Não informado')}`,
    `Cliente: ${String(client || 'Não informado')}`,
    `Arquivo: ${String(originalName || 'MD.pdf')}`,
    `Páginas extraídas: ${Number(extraction?.totalPages || 0)}`,
    '',
    '--- INÍCIO DO TEXTO DO MEMORIAL DESCRITIVO ---',
    textForAssistant,
    '--- FIM DO TEXTO DO MEMORIAL DESCRITIVO ---',
  ].join('\n');
}

function buildSegmentedMdPrompt(textForAssistant = '') {
  const serviceCatalogText = formatMdServiceCatalogForPrompt(readMdServiceCatalogCached());
  const instructionText = readAssistantInstruction(MD_LABOR_INSTRUCTION_NAME);

  return [
    instructionText,
    '',
    '# Guia de Técnicas e Serviços',
    '',
    serviceCatalogText || '- Catálogo indisponível.',
    '',
    'Memorial Descritivo:',
    textForAssistant,
  ].join('\n');
}

class CrosscheckingMdService {
  constructor() {
    const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
  }

  isEnabled() {
    return Boolean(this.client);
  }

  getAssistantId() {
    return String(
      process.env.CROSSCHECKING_MD_ASSISTANT_ID
      || process.env.SECONDBRAIN_ASSISTANT_ID
      || ''
    ).trim();
  }

  getSegmentedModel() {
    return String(
      process.env.CROSSCHECKING_MD_SEGMENT_MODEL
      || process.env.OPENAI_MODEL
      || 'gpt-4o-mini'
    ).trim();
  }

  async runConfiguredChecklistAnalysis({
    assistantId = '',
    assistantSettings = {},
    businessTitle = '',
    client = '',
    originalName = '',
    extraction = null,
    textForAssistant = '',
    extractedPages = 0,
    extractedTextChars = 0,
    extractedText = '',
  } = {}) {
    const truncatedForAssistant = textForAssistant.length < extractedText.length;

    if (!assistantId) {
      return {
        status: 'skipped',
        reason: 'Nenhum assistant_id configurado (CROSSCHECKING_MD_ASSISTANT_ID/SECONDBRAIN_ASSISTANT_ID).',
        extractedPages,
        extractedTextChars,
        extractedText,
        truncatedForAssistant,
        analyzedAt: new Date().toISOString(),
      };
    }

    try {
      const thread = await this.client.beta.threads.create();
      const prompt = buildDynamicPrompt({
        settings: assistantSettings,
        businessTitle,
        client,
        originalName,
        extraction,
        textForAssistant,
      });

      await this.client.beta.threads.messages.create(thread.id, {
        role: 'user',
        content: prompt,
      });

      const run = await this.client.beta.threads.runs.createAndPoll(thread.id, {
        assistant_id: assistantId,
      });

      if (run?.status !== 'completed') {
        return {
          status: 'error',
          reason: `Execução do assistente finalizou com status "${String(run?.status || 'desconhecido')}".`,
          assistantId,
          threadId: thread.id,
          runId: run?.id || null,
          extractedPages,
          extractedTextChars,
          extractedText,
          truncatedForAssistant,
          analyzedAt: new Date().toISOString(),
        };
      }

      const messages = await this.client.beta.threads.messages.list(thread.id, {
        order: 'desc',
        limit: 10,
      });

      const assistantMessage = (messages?.data || []).find((msg) => msg?.role === 'assistant');
      const responseText = resolveAssistantText(assistantMessage);

      return {
        status: 'completed',
        assistantId,
        threadId: thread.id,
        runId: run.id,
        briefingKey: String(assistantSettings?.md?.briefingKey || 'briefing'),
        responseField: String(assistantSettings?.md?.responseField || 'resposta'),
        statusField: String(assistantSettings?.md?.statusField || 'status'),
        analysisItems: Array.isArray(assistantSettings?.md?.items) ? assistantSettings.md.items : [],
        extractedPages,
        extractedTextChars,
        extractedText,
        truncatedForAssistant,
        response: responseText || 'Assistente concluiu a análise, mas não retornou texto.',
        analyzedAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Crosschecking MD configured checklist analysis failed', {
        error: error?.message || String(error),
      });
      return {
        status: 'error',
        reason: error?.message || 'Falha ao analisar MD com assistente OpenAI.',
        extractedPages,
        extractedTextChars,
        extractedText,
        truncatedForAssistant,
        analyzedAt: new Date().toISOString(),
      };
    }
  }

  async runSegmentedMdAnalysis({
    textForAssistant = '',
    extractedPages = 0,
    extractedTextChars = 0,
    extractedText = '',
  } = {}) {
    const truncatedForAssistant = textForAssistant.length < extractedText.length;

    if (!this.isEnabled()) {
      return {
        status: 'skipped',
        reason: 'OPENAI_API_KEY nao configurada.',
        promptVersion: SEGMENTED_MD_PROMPT_VERSION,
        extractedPages,
        extractedTextChars,
        truncatedForAssistant,
        analyzedAt: new Date().toISOString(),
      };
    }

    try {
      const model = this.getSegmentedModel();
      const prompt = buildSegmentedMdPrompt(textForAssistant);
      const response = await this.client.chat.completions.create({
        model,
        temperature: 0,
        max_tokens: 1600,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Você analisa memoriais descritivos para apoiar a formação de preço do crosschecking. Responda sempre apenas com JSON válido.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const rawResponse = resolveChatCompletionText(response);
      const parsedResponse = parseJsonObjectSafe(rawResponse);
      if (!parsedResponse) {
        return {
          status: 'error',
          reason: 'A camada segmentada não retornou um JSON válido.',
          promptVersion: SEGMENTED_MD_PROMPT_VERSION,
          model,
          rawResponse,
          extractedPages,
          extractedTextChars,
          truncatedForAssistant,
          analyzedAt: new Date().toISOString(),
        };
      }

      return {
        status: 'completed',
        promptVersion: SEGMENTED_MD_PROMPT_VERSION,
        model,
        rawResponse,
        parsedResponse,
        extractedPages,
        extractedTextChars,
        truncatedForAssistant,
        analyzedAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Crosschecking MD segmented analysis failed', {
        error: error?.message || String(error),
      });
      return {
        status: 'error',
        reason: error?.message || 'Falha ao executar a camada segmentada do MD.',
        promptVersion: SEGMENTED_MD_PROMPT_VERSION,
        extractedPages,
        extractedTextChars,
        truncatedForAssistant,
        analyzedAt: new Date().toISOString(),
      };
    }
  }

  async analyzeMdPdf({ filePath, originalName = '', businessTitle = '', client = '' } = {}) {
    let extraction = null;
    let extractedText = '';
    let extractedPages = 0;
    let extractedTextChars = 0;
    let textForAssistant = '';

    try {
      extraction = await pdfTextExtractorService.extractFromPath(filePath);
      extractedText = String(extraction?.text || '').trim();
      extractedPages = Number(extraction?.totalPages || 0);
      extractedTextChars = extractedText.length;
      textForAssistant = truncateForAssistant(extractedText);
    } catch (error) {
      logger.error('Crosschecking MD extraction failed', {
        error: error?.message || String(error),
      });
      return {
        status: 'error',
        reason: error?.message || 'Falha ao extrair texto do PDF.',
        extractedPages: 0,
        extractedTextChars: 0,
        extractedText: '',
        analyzedAt: new Date().toISOString(),
      };
    }

    if (!extractedText) {
      return {
        status: 'error',
        reason: 'Nao foi possivel extrair texto legivel do PDF.',
        extractedPages,
        extractedTextChars: 0,
        extractedText: '',
        analyzedAt: new Date().toISOString(),
      };
    }

    try {
      if (!this.isEnabled()) {
        return {
          status: 'skipped',
          reason: 'OPENAI_API_KEY nao configurada.',
          extractedPages,
          extractedTextChars,
          extractedText,
          analyzedAt: new Date().toISOString(),
          segmentedAnalysis: {
            status: 'skipped',
            reason: 'OPENAI_API_KEY nao configurada.',
            promptVersion: SEGMENTED_MD_PROMPT_VERSION,
            extractedPages,
            extractedTextChars,
            truncatedForAssistant: textForAssistant.length < extractedText.length,
            analyzedAt: new Date().toISOString(),
          },
        };
      }

      const assistantId = this.getAssistantId();
      const assistantSettings = readAssistantSettings();
      const baseArgs = {
        assistantId,
        assistantSettings,
        businessTitle,
        client,
        originalName,
        extraction,
        textForAssistant,
        extractedPages,
        extractedTextChars,
        extractedText,
      };

      const [configuredChecklist, segmentedAnalysis] = await Promise.all([
        this.runConfiguredChecklistAnalysis(baseArgs),
        this.runSegmentedMdAnalysis(baseArgs),
      ]);

      return {
        ...configuredChecklist,
        segmentedAnalysis,
      };
    } catch (error) {
      logger.error('Crosschecking MD analysis failed', {
        error: error?.message || String(error),
      });
      return {
        status: 'error',
        reason: error?.message || 'Falha ao analisar MD com assistente OpenAI.',
        extractedPages,
        extractedTextChars,
        extractedText,
        truncatedForAssistant: textForAssistant.length < extractedText.length,
        analyzedAt: new Date().toISOString(),
        segmentedAnalysis: {
          status: 'error',
          reason: error?.message || 'Falha ao executar a camada segmentada do MD.',
          promptVersion: SEGMENTED_MD_PROMPT_VERSION,
          extractedPages,
          extractedTextChars,
          truncatedForAssistant: textForAssistant.length < extractedText.length,
          analyzedAt: new Date().toISOString(),
        },
      };
    }
  }
}

export default new CrosscheckingMdService();
