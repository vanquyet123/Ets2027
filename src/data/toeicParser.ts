import type {
  OptionKey,
  Passage,
  Question,
  QuestionCategory,
  QuestionVocabNote,
  ToeicDataset,
  VocabItem,
  VocabSheet,
} from '../types/toeic';

export const QUESTION_CATEGORIES: Record<number, QuestionCategory> = {
  101: 'Word Form',
  102: 'Word Form',
  103: 'Vocabulary',
  104: 'Preposition & Connector',
  105: 'Word Form',
  106: 'Vocabulary',
  107: 'Vocabulary',
  108: 'Grammar',
  109: 'Word Form',
  110: 'Preposition & Connector',
  111: 'Vocabulary',
  112: 'Word Form',
  113: 'Vocabulary',
  114: 'Vocabulary',
  115: 'Preposition & Connector',
  116: 'Grammar',
  117: 'Vocabulary',
  118: 'Preposition & Connector',
  119: 'Word Form',
  120: 'Word Form',
  121: 'Vocabulary',
  122: 'Preposition & Connector',
  123: 'Grammar',
  124: 'Grammar',
  125: 'Preposition & Connector',
  126: 'Word Form',
  127: 'Word Form',
  128: 'Vocabulary',
  129: 'Vocabulary',
  130: 'Grammar',
  131: 'Grammar',
  132: 'Sentence Insertion',
  133: 'Grammar',
  134: 'Grammar',
  135: 'Preposition & Connector',
  136: 'Sentence Insertion',
  137: 'Vocabulary',
  138: 'Preposition & Connector',
  139: 'Grammar',
  140: 'Vocabulary',
  141: 'Word Form',
  142: 'Sentence Insertion',
  143: 'Sentence Insertion',
  144: 'Preposition & Connector',
  145: 'Word Form',
  146: 'Vocabulary',
};

const SHEET_THEMES: Record<number, string> = {
  1: 'Workplace, Hospitality & Finance',
  2: 'Operations, Retail & Environment',
  3: 'Events, Media & Civic Facilities',
  4: 'Compliance, Projects & Travel',
  5: 'Leadership, Logistics & Renovation',
  6: 'Services, Commerce & Recognition',
  7: 'HR, Regulations & Conservation',
  8: 'Scheduling, Tourism & Analytics',
  9: 'Procurement, Supply & Recall Blanks',
  10: 'Part 5–6 Core Review & Leasing',
};

function normalizeOcrText(text: string): string {
  return text
    .replace(/\bjoum bly\.com\b/gi, 'joumbly.com')
    .replace(/\bJoum bly\b/g, 'Joumbly')
    .replace(/\bthe otion\b/g, 'the option')
    .replace(/\bactivate the triel\b/g, 'activate the trial')
    .replace(/khách hàng bán tới/g, 'khách hàng tuần tới')
    .replace(/đề cập dẫn thời gian/g, 'đề cập đến thời gian')
    .replace(/muốn cần đổi thời gian/g, 'muốn thay đổi thời gian')
    .replace(/Để cập đến việc gia hạn/g, 'Đề cập đến việc gia hạn')
    .replace(/(\d+)\.\./g, '$1.')
    .trim();
}

function buildPassages(): Passage[] {
  return [
    {
      id: 'p6-131-134',
      page: 19,
      range: [131, 134],
      kind: 'Notice',
      title: 'RAIUN SOFT DRINK COMPANY',
      company: 'Raiun Soft Drink Co.',
      headerLines: ['Attention Night Shift Employees:'],
      paragraphs: [
        'Technicians from Akimoto Pump and Supply Company will be working on-site overnight from September 15 to 16. -------131. will be replacing the damaged vacuum pump on one of the bottle-filling machines. While the machine is out of service, we have a perfect opportunity to perform maintenance on the conveyor belt system that serves it. -------132. At the beginning of your shift, please start immediately lubricating the bearings in the belt system. Your supervisor will let you know if there are -------133. tasks that need to be done. We expect that this work will be completed within six hours. Bottling operations -------134. with the next shift on the morning of September 16.',
      ],
    },
    {
      id: 'p6-135-138',
      page: 20,
      range: [135, 138],
      kind: 'Information',
      title: 'Visit the Caradine Chocolate Factory',
      company: 'Caradine Chocolate',
      paragraphs: [
        'The Caradine Chocolate Company opened its doors 25 years ago and has gained a reputation -------135. producing some of the finest chocolates in Zurich. -------136. And all Caradine chocolates are made from sustainably grown cocoa beans. Enjoy an -------137. visit of the factory and learn the basics about how the beans are grown, harvested, and processed. You will view the factory floor from an observation deck, take part in hands-on activities at our educational center, and learn about the history of chocolate and its cultural significance. -------138., there will be plenty of samples! The factory is open to visitors daily, from 10:00 to 11:00 A.M.',
      ],
    },
    {
      id: 'p6-139-142',
      page: 21,
      range: [139, 142],
      kind: 'E-mail',
      title: 'Special offer',
      company: 'Joumbly',
      headerLines: [
        'To: t_sadler@goshenplumbing.com',
        'From: customersupport@joumbly.com',
        'Date: April 28',
        'Subject: Special offer',
      ],
      paragraphs: [
        'Dear Mr. Sadler,',
        'Thank you for using the Joumbly task management tool. Now that you have had a chance to familiarize -------139. with the basics, we would like to offer you a one-month free trial of our premium version. There is nothing you need to do to -------140. the trial. Simply log into your -------141. account and you will see that you have full access for 30 days.',
        'Running a business like yours means you are constantly multitasking—creating estimates and work orders, responding to urgent requests, dispatching crew members, and handling administrative work. -------142. We hope you will take advantage of the free trial, at the end of which you will have the option to continue with the premium version for the low rate of $59.99 per month.',
      ],
      signOff: ['Sincerely,', 'Joumbly Customer Support'],
    },
    {
      id: 'p6-143-146',
      page: 22,
      range: [143, 146],
      kind: 'Policy',
      title: 'Sepp Rental Cars — Late Return Policy',
      company: 'Sepp Rental Cars',
      paragraphs: [
        'All customers are expected to return vehicles by the date and time specified in the rental agreement. We do offer a half-hour grace period for late returns at no additional charge. -------143. Beyond thirty minutes, you will be charged a $10 late fee per hour. If you fail to return your vehicle within 24 hours of the time listed in your agreement -------144. prior approval, you will be charged the maximum daily rate until the vehicle is returned.',
        'If you wish to modify your rental period, contact us at least one day before your -------145. return date. -------146. are subject to vehicle availability and current rates.',
      ],
    },
  ];
}

function getPassageIdForQuestion(id: number): string | undefined {
  if (id >= 131 && id <= 134) return 'p6-131-134';
  if (id >= 135 && id <= 138) return 'p6-135-138';
  if (id >= 139 && id <= 142) return 'p6-139-142';
  if (id >= 143 && id <= 146) return 'p6-143-146';
  return undefined;
}

function extractContextSentence(passage: Passage, qId: number): string {
  const full = passage.paragraphs.join(' ');
  const token = `-------${qId}.`;
  const idx = full.indexOf(token);
  if (idx === -1) return `Select the best option to complete blank ${qId}.`;

  // Split cautiously around sentence boundaries (ignoring abbreviations like A.M. or Mr.)
  const safe = full
    .replace(/\b(Mr|Ms|Mrs|Dr|St|Inc|Co)\./g, '$1<DOT>')
    .replace(/([AP])\.M\./g, '$1<DOT>M<DOT>')
    .replace(/-------(\d+)\./g, '-------$1<DOT>');

  const sentences = safe.split(/(?<=[.!?:])\s+/);
  const match = sentences.find((s) => s.includes(`-------${qId}<DOT>`));
  if (!match) return `Complete blank ${qId} in the ${passage.kind.toLowerCase()}.`;

  const restored = match.replace(/<DOT>/g, '.').trim();
  if (restored.replace(`-------${qId}.`, '').trim().length < 4) {
    return `Choose the sentence that best fits position [${qId}] in the ${passage.kind.toLowerCase()}.`;
  }
  return restored;
}

export function parseToeicDataset(raw: string): ToeicDataset {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const part2Start = lines.findIndex((l) => l.includes('PHẦN 2:'));
  const readingLines = part2Start === -1 ? lines : lines.slice(0, part2Start);
  const vocabLines = part2Start === -1 ? [] : lines.slice(part2Start);

  const passages = buildPassages();
  const passageMap = new Map(passages.map((p) => [p.id, p]));

  const questions: Question[] = [];
  let currentPage = 16;
  let currentPart: 5 | 6 = 5;
  let i = 0;

  while (i < readingLines.length) {
    const line = readingLines[i].trim();

    const pageMatch = line.match(/^---\s*TRANG\s+(\d+)\s*---$/i);
    if (pageMatch) {
      currentPage = Number(pageMatch[1]);
      i += 1;
      continue;
    }

    if (/^PART\s+5$/i.test(line)) {
      currentPart = 5;
      i += 1;
      continue;
    }
    if (/^PART\s+6$/i.test(line)) {
      currentPart = 6;
      i += 1;
      continue;
    }

    const qMatch = line.match(/^(1\d{2})\.\s+(.+)$/);
    if (qMatch) {
      const id = Number(qMatch[1]);
      const rest = qMatch[2].trim();
      let prompt = '';
      const options: Partial<Record<OptionKey, string>> = {};
      let answer: OptionKey = 'A';

      // Part 6 places option (A) on the same line as the question number.
      const inlineOptA = rest.match(/^\(A\)\s*(.+)$/);
      if (inlineOptA) {
        let val = inlineOptA[1].trim();
        if (val.includes('✓')) {
          answer = 'A';
          val = val.replace('✓', '').trim();
        }
        options.A = normalizeOcrText(val);
      } else {
        prompt = normalizeOcrText(rest);
      }

      i += 1;
      let explanation = '';
      let translation = '';
      const vocab: QuestionVocabNote[] = [];
      let inVocab = false;

      while (i < readingLines.length) {
        const cur = readingLines[i].trim();
        if (
          cur === '' ||
          /^---\s*TRANG\s+\d+\s*---$/i.test(cur) ||
          /^\(Cuối trang:/.test(cur) ||
          /^(1\d{2})\.\s+/.test(cur)
        ) {
          if (/^(1\d{2})\.\s+/.test(cur) || /^---\s*TRANG/.test(cur)) {
            break;
          }
          i += 1;
          if (cur === '' && explanation && translation) {
            break;
          }
          continue;
        }

        const optMatch = cur.match(/^\(([A-D])\)\s*(.+)$/);
        if (optMatch) {
          const key = optMatch[1] as OptionKey;
          let val = optMatch[2].trim();
          if (val.includes('✓')) {
            answer = key;
            val = val.replace('✓', '').trim();
          }
          options[key] = normalizeOcrText(val);
          i += 1;
          continue;
        }

        if (cur.startsWith('Giải thích:')) {
          explanation = normalizeOcrText(cur.replace(/^Giải thích:\s*/, ''));
          inVocab = false;
          i += 1;
          continue;
        }

        if (cur.startsWith('Nghĩa câu:')) {
          translation = normalizeOcrText(cur.replace(/^Nghĩa câu:\s*/, ''));
          inVocab = false;
          i += 1;
          continue;
        }

        if (cur.startsWith('Từ vựng:')) {
          inVocab = true;
          i += 1;
          continue;
        }

        if (inVocab && cur.startsWith('-')) {
          const stripped = cur.replace(/^-\s*/, '');
          const colonIdx = stripped.indexOf(':');
          if (colonIdx !== -1) {
            vocab.push({
              term: stripped.slice(0, colonIdx).trim(),
              meaning: stripped.slice(colonIdx + 1).trim(),
            });
          }
          i += 1;
          continue;
        }

        i += 1;
      }

      const passageId = currentPart === 6 ? getPassageIdForQuestion(id) : undefined;
      if (!prompt && passageId) {
        const passage = passageMap.get(passageId);
        if (passage) {
          prompt = extractContextSentence(passage, id);
        }
      }

      if (options.A && options.B && options.C && options.D) {
        questions.push({
          id,
          part: currentPart,
          page: currentPage,
          passageId,
          prompt,
          options: {
            A: options.A,
            B: options.B,
            C: options.C,
            D: options.D,
          },
          answer,
          explanation,
          translation,
          vocab,
          category: QUESTION_CATEGORIES[id] ?? 'Vocabulary',
        });
      }
      continue;
    }

    i += 1;
  }

  // Parse Part 2: 10 vocabulary sheets
  const vocab: VocabItem[] = [];
  let currentSheet = 0;

  for (const rawLine of vocabLines) {
    const line = rawLine.trim();
    if (!line) continue;

    const sheetMatch = line.match(/^===\s*HÌNH\s+(\d+)\s*===$/i);
    if (sheetMatch) {
      currentSheet = Number(sheetMatch[1]);
      continue;
    }

    if (currentSheet === 0) continue;

    const entryMatch = line.match(/^(\d+)\.\s+(.+?)\s*\|\s*(.+)$/);
    if (entryMatch) {
      const index = Number(entryMatch[1]);
      const term = entryMatch[2].trim();
      const meaning = entryMatch[3].trim();
      const isBlank = term === '[Trống]' || term === '';

      vocab.push({
        id: `s${currentSheet}-${String(index).padStart(2, '0')}`,
        sheet: currentSheet,
        index,
        term: isBlank ? '[Trống]' : term,
        meaning,
        isBlank,
      });
    }
  }

  const sheets: VocabSheet[] = [];
  for (let s = 1; s <= 10; s += 1) {
    const items = vocab.filter((v) => v.sheet === s).sort((a, b) => a.index - b.index);
    const firstNonBlank = items.find((v) => !v.isBlank)?.term ?? items[0]?.term ?? '';
    const lastNonBlank = [...items].reverse().find((v) => !v.isBlank)?.term ?? items[items.length - 1]?.term ?? '';
    sheets.push({
      sheet: s,
      label: `Sheet ${s}`,
      firstTerm: firstNonBlank,
      lastTerm: lastNonBlank,
      count: items.length,
      blankCount: items.filter((v) => v.isBlank).length,
      theme: SHEET_THEMES[s] ?? `Vocabulary Set ${s}`,
    });
  }

  questions.sort((a, b) => a.id - b.id);
  vocab.sort((a, b) => a.sheet - b.sheet || a.index - b.index);

  return { questions, passages, vocab, sheets };
}
