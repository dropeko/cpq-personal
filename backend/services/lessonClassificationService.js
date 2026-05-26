import OpenAI from 'openai';
import logger from '../utils/logger.js';

const CATEGORY_OPTIONS = {
  'Proposta T\u00e9cnica': [
    'Metodologia',
    'Premissas',
    'Fora de Escopo',
    'Histograma / Cronograma',
  ],
  'Proposta Comercial': [
    'Prazo de Pagamento',
    'Crit\u00e9rio de Medi\u00e7\u00e3o',
    'Planilha de Pre\u00e7os Unit\u00e1rios (PPU)',
    'Notas Comerciais',
  ],
  'PFP \u2013 Planilha de Forma\u00e7\u00e3o de Pre\u00e7os': [
    'Mobiliza\u00e7\u00e3o',
    'Log\u00edstica',
    'Rateio',
    'M\u00e3o de Obra',
    'Equipamentos / Ferramentas',
    'Benef\u00edcios',
    'EPIs',
    'Sa\u00fade e Seguran\u00e7a no Trabalho (SMS)',
    'Histograma / Cronograma',
  ],
  'Contrato': [
    'Multa',
    'Reajuste',
    'Responsabilidades / Obriga\u00e7\u00f5es',
  ],
  'Relacionamento com o cliente / Follow up': [
    'N\u00e3o aplic\u00e1vel',
  ],
};

const SYSTEM_PROMPT = `PROMPT – Classificacao de Licao Aprendida (2 niveis)

Voce e um assistente especializado em analise de propostas, contratos e processos comerciais.

Sua tarefa e classificar uma licao aprendida em dois niveis:

Categoria
Sub-categoria

A classificacao deve refletir o assunto principal da licao aprendida.

Entrada
Voce recebera um texto livre descrevendo uma licao aprendida.

Saida esperada
Retorne exclusivamente no seguinte formato JSON:

{
  "categoria": "",
  "sub_categoria": "",
  "justificativa": ""
}

Regras obrigatorias
Utilize somente as categorias e sub-categorias listadas abaixo.
Escolha apenas uma categoria e apenas uma sub-categoria.
Nao crie, altere ou adapte nomes das categorias ou sub-categorias.
Classifique com base no tema central da licao aprendida.
Caso a categoria seja "Relacionamento com o cliente / Follow up", utilize:
"sub_categoria": "Nao aplicavel"

Categorias e Sub-categorias permitidas
1) Proposta Tecnica
Metodologia
Premissas
Fora de Escopo
Histograma / Cronograma

2) Proposta Comercial
Prazo de Pagamento
Criterio de Medicao
Planilha de Precos Unitarios (PPU)
Notas Comerciais

3) PFP – Planilha de Formacao de Precos
Mobilizacao
Logistica
Rateio
Mao de Obra
Equipamentos / Ferramentas
Beneficios
EPIs
Saude e Seguranca no Trabalho (SMS)
Histograma / Cronograma

4) Contrato
Multa
Reajuste
Responsabilidades / Obrigacoes

5) Relacionamento com o cliente / Follow up
Nao aplicavel

Diretrizes de decisao (use implicitamente)
Proposta Tecnica -> escopo, metodo, premissas tecnicas, planejamento tecnico.
Proposta Comercial -> condicoes comerciais, pagamento, medicoes, observacoes comerciais.
PFP -> composicao de custos, insumos, mao de obra, equipamentos, encargos e rateios.
Contrato -> clausulas contratuais, riscos legais, penalidades e obrigacoes.
Relacionamento com o cliente / Follow up -> comunicacao, alinhamento, negociacao, retorno ao cliente.
`;

const CATEGORY_KEY_MAP = new Map();
const SUBCATEGORY_KEY_MAP = new Map();

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

Object.entries(CATEGORY_OPTIONS).forEach(([category, subcategories]) => {
  CATEGORY_KEY_MAP.set(normalizeKey(category), category);
  const subMap = new Map();
  subcategories.forEach((subcategory) => {
    subMap.set(normalizeKey(subcategory), subcategory);
  });
  SUBCATEGORY_KEY_MAP.set(category, subMap);
});

function extractJson(text) {
  if (!text) return null;
  const cleaned = String(text)
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const snippet = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(snippet);
  } catch (error) {
    return null;
  }
}

function normalizeClassification(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const categoria = CATEGORY_KEY_MAP.get(normalizeKey(raw.categoria));
  if (!categoria) return null;

  if (categoria === 'Relacionamento com o cliente / Follow up') {
    return {
      categoria,
      sub_categoria: 'N\u00e3o aplic\u00e1vel',
      justificativa: String(raw.justificativa || '').trim(),
    };
  }

  const subMap = SUBCATEGORY_KEY_MAP.get(categoria);
  const sub_categoria = subMap?.get(normalizeKey(raw.sub_categoria)) || '';
  if (!sub_categoria) return null;

  return {
    categoria,
    sub_categoria,
    justificativa: String(raw.justificativa || '').trim(),
  };
}

function diagnoseClassification(raw) {
  if (!raw || typeof raw !== 'object') {
    return 'JSON invalido ou vazio.';
  }
  const categoriaRaw = String(raw.categoria || '').trim();
  const categoria = CATEGORY_KEY_MAP.get(normalizeKey(categoriaRaw));
  if (!categoria) {
    return `Categoria invalida: ${categoriaRaw || '(vazio)'}.`;
  }

  const subRaw = String(raw.sub_categoria || '').trim();
  const subNormalized = normalizeKey(subRaw);
  if (categoria === 'Relacionamento com o cliente / Follow up') {
    const expected = normalizeKey('N\u00e3o aplic\u00e1vel');
    if (subNormalized !== expected) {
      return 'Sub_categoria invalida para "Relacionamento com o cliente / Follow up". Use "Nao aplicavel".';
    }
    return null;
  }

  const subMap = SUBCATEGORY_KEY_MAP.get(categoria);
  if (!subMap || !subMap.get(subNormalized)) {
    if (subNormalized === normalizeKey('N\u00e3o aplic\u00e1vel')) {
      return 'Sub_categoria "Nao aplicavel" so pode ser usada com "Relacionamento com o cliente / Follow up".';
    }
    return `Sub_categoria invalida para "${categoria}": ${subRaw || '(vazio)'}.`;
  }

  return null;
}

class LessonClassificationService {
  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.openai = apiKey ? new OpenAI({ apiKey }) : null;
  }

  isEnabled() {
    return Boolean(this.openai);
  }

  async classifyLesson(content = '') {
    const safeContent = String(content || '').trim();
    if (!safeContent) {
      return {
        status: 'skipped',
        error: 'Sem conteudo para classificar.',
        classification: null,
      };
    }
    if (!this.openai) {
      const reason = 'OPENAI_API_KEY nao configurada';
      logger.warn('Lesson classification skipped: OPENAI_API_KEY not configured');
      return { status: 'error', error: reason, classification: null };
    }

    try {
      const model = process.env.LESSON_CLASSIFIER_MODEL
        || process.env.OPENAI_MODEL
        || 'gpt-4o-mini';
      const baseMessages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: safeContent },
      ];
      const response = await this.openai.chat.completions.create({
        model,
        temperature: 0,
        max_tokens: 220,
        response_format: { type: 'json_object' },
        messages: baseMessages,
      });

      const text = response?.choices?.[0]?.message?.content || '';
      const parsed = extractJson(text);
      const normalized = normalizeClassification(parsed);
      if (normalized) {
        return {
          status: 'success',
          error: null,
          classification: normalized,
          raw_response: text,
        };
      }

      const reason = diagnoseClassification(parsed) || 'Resposta da IA fora do formato esperado.';
      const retryMessage = `Sua resposta anterior foi invalida: ${reason} Responda novamente somente com JSON valido e sub_categoria permitida.`;
      const retry = await this.openai.chat.completions.create({
        model,
        temperature: 0,
        max_tokens: 220,
        response_format: { type: 'json_object' },
        messages: [
          ...baseMessages,
          { role: 'assistant', content: text },
          { role: 'user', content: retryMessage },
        ],
      });

      const retryText = retry?.choices?.[0]?.message?.content || '';
      const retryParsed = extractJson(retryText);
      const retryNormalized = normalizeClassification(retryParsed);
      if (!retryNormalized) {
        const retryReason = diagnoseClassification(retryParsed) || reason;
        logger.warn('Lesson classification failed to normalize response', { text: retryText });
        return {
          status: 'error',
          error: retryReason,
          classification: null,
          raw_response: retryText || text,
        };
      }

      return {
        status: 'success',
        error: null,
        classification: retryNormalized,
        raw_response: retryText,
      };
    } catch (error) {
      const rawMessage = String(error?.message || '').trim();
      const clipped = rawMessage.length > 180 ? `${rawMessage.slice(0, 177)}...` : rawMessage;
      const reason = clipped ? `Erro ao chamar OpenAI: ${clipped}` : 'Erro ao chamar OpenAI.';
      logger.error('Lesson classification error', { message: rawMessage || 'Unknown error' });
      return {
        status: 'error',
        error: reason,
        classification: null,
        raw_response: null,
      };
    }
  }
}

export default new LessonClassificationService();
