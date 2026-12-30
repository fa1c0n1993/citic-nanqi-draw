'use strict';

const DEFAULT_QUIZ_QUESTIONS = [
  {
    id: 1,
    category: 'fun',
    tag: '银行冷笑话',
    question: '为什么银行的门大多做成“推拉门”或“旋转门”，很少做成完全敞开的大门？',
    options: [
      'A. 主要是为了挡风保暖',
      'B. 寓意“财气”和客户只进不出、聚财纳福',
      'C. 防止隔壁同行来串门',
      'D. 顺便帮客户锻炼臂力'
    ],
    answer: 'B. 寓意“财气”和客户只进不出、聚财纳福！',
    explanation: '除了安防与节能保暖外，更讨个“聚财纳福”的好彩头，祝南七支行新的一年财源广进、人气爆棚！'
  },
  {
    id: 2,
    category: 'fun',
    tag: '脑筋急转弯',
    question: '世界上哪家“银行”全年无休、从不收手续费，人人都往里“存”过，却从来没人能“取”出来一分钱？',
    options: [
      'A. 瑞士银行',
      'B. 时间银行',
      'C. 猪猪存钱罐',
      'D. 零钱通'
    ],
    answer: 'B. 时间银行',
    explanation: '时间一去不复返，只能珍惜不能倒退！所以今晚吃好喝好、尽情开心最重要！'
  },
  {
    id: 3,
    category: 'fun',
    tag: '现场互动',
    question: '5 秒快问快答！请答题人一口气说出今晚到场的「三位行长」称呼，并现场送上一句新年/晚宴祝福语！',
    options: [],
    answer: '周纲行长、祖行长（祖国恒）、许行长（许璐璐）＋ 现场送上真诚祝福！',
    explanation: '气氛担当必答题！表达顺畅、祝福走心，全场鼓掌通过即可领取奖品！'
  },
  {
    id: 4,
    category: 'fun',
    tag: '网点趣闻',
    question: '客户去银行存 100 块钱，柜员问存定期还是活期，客户脱口而出：“存‘死期’！” 为什么大家都笑了？',
    options: [
      'A. 民间常把定期存款戏称为“死期”',
      'B. 100 元不能存定期',
      'C. 银行没有定期业务',
      'D. 柜员听成了“星期”'
    ],
    answer: 'A. 民间常把定期存款戏称为“死期”',
    explanation: '一线网点常见可爱口误！正式业务名称是“整存整取定期存款”，听完让人忍俊不禁~'
  },
  {
    id: 5,
    category: 'banking',
    tag: '银行业务 · 存款保险',
    question: '根据我国《存款保险条例》，同一存款人在同一家投保机构所有被保险存款账户的本金和利息合并计算，最高偿付限额是多少？',
    options: [
      'A. 20 万元人民币',
      'B. 50 万元人民币',
      'C. 100 万元人民币',
      'D. 不设上限'
    ],
    answer: 'B. 50 万元人民币',
    explanation: '存款保险实行限额偿付，最高偿付限额为人民币 50 万元，超出部分依法从投保机构清算财产中受偿，是日常厅堂服务与消保宣教的高频核心知识点！'
  },
  {
    id: 6,
    category: 'fun',
    tag: '吉祥成语挑战',
    question: '10 秒抢答挑战！请一口气说出 4 个带有「金」「财」或「发」字的成语或四字吉祥话（不能重复）！',
    options: [],
    answer: '参考：财源滚滚、恭喜发财、日进斗金、招财进宝、金玉满堂、点石成金、发扬光大等',
    explanation: '连出四个好彩头，为南七支行送上满满财运，全场掌声颁奖！'
  },
  {
    id: 7,
    category: 'fun',
    tag: '生活冷知识',
    question: '大家每天都和金融打交道，请问第五套人民币 100 元纸币背面印制的我国著名建筑是哪一座？',
    options: [
      'A. 天安门城楼',
      'B. 人民大会堂',
      'C. 故宫太和殿',
      'D. 国家大剧院'
    ],
    answer: 'B. 人民大会堂',
    explanation: '100 元背面是庄严的北京人民大会堂（50 元布达拉宫、20 元桂林山水、10 元长江三峡、5 元泰山、1 元西湖三潭印月）。'
  },
  {
    id: 8,
    category: 'fun',
    tag: '职场幽默',
    question: '哪些字眼平时工作群里看到会心头一紧，但在年终奖或业绩播报里看到却会笑开花？',
    options: [
      'A. “加”班 / “加”薪',
      'B. “零”容忍 / 多几个“零”',
      'C. 监管“红”线 / 业绩开门“红”',
      'D. 以上全都太真实了！'
    ],
    answer: 'D. 以上全都太真实了！',
    explanation: '金融人真实写照！祝南七支行全体同事新的一年奖金多几个“零”，业绩天天“开门红”！'
  },
  {
    id: 9,
    category: 'fun',
    tag: '同桌默契',
    question: '暖心互动题！请答题人邀请身旁的一位同桌同事一起举杯（茶水饮料皆可），并当面互相夸赞对方一个工作或生活中的闪光点！',
    options: [],
    answer: '双方真诚互夸并举杯同庆，收获全场掌声即可领奖！',
    explanation: '最好的团队氛围就是彼此看见闪光点，为温暖有爱的南七支行大家庭干杯！'
  },
  {
    id: 10,
    category: 'banking',
    tag: '银行业务 · 中信与合规',
    question: '中信银行全国统一官方客户服务热线号码，以及反洗钱工作中「了解你的客户（客户身份识别）」的英文简称分别是？',
    options: [
      'A. 95558 / KYC',
      'B. 95588 / KYC',
      'C. 95558 / VIP',
      'D. 95566 / AML'
    ],
    answer: 'A. 95558 / KYC（Know Your Customer）',
    explanation: '中信银行官方客服热线是 95558；KYC（了解你的客户）是银行反洗钱与合规风控的基石，南七支行业务发展与合规经营两手都硬！'
  }
];

function cloneQuizQuestions(questions) {
  const src = Array.isArray(questions) && questions.length > 0 ? questions : DEFAULT_QUIZ_QUESTIONS;
  return src.map((q, idx) => ({
    id: Number(q.id) || (idx + 1),
    category: q.category === 'banking' ? 'banking' : 'fun',
    tag: String(q.tag || (q.category === 'banking' ? '银行业务' : '活跃气氛')).trim(),
    question: String(q.question || '').trim(),
    options: Array.isArray(q.options) ? q.options.map((o) => String(o || '').trim()).filter(Boolean) : [],
    answer: String(q.answer || '').trim(),
    explanation: String(q.explanation || '').trim()
  }));
}

function createInitialQuizState(questions) {
  return {
    questions: cloneQuizQuestions(questions || DEFAULT_QUIZ_QUESTIONS),
    revealedIds: [],
    selectedOptions: {}
  };
}

function revealQuizQuestion(quizState, id, selectedOptionIdx) {
  const qid = Number(id);
  const questions = cloneQuizQuestions(quizState.questions);
  const revealedSet = new Set((quizState.revealedIds || []).map(Number));
  revealedSet.add(qid);
  const selectedOptions = Object.assign({}, quizState.selectedOptions || {});
  if (typeof selectedOptionIdx === 'number' && selectedOptionIdx >= 0) {
    selectedOptions[qid] = selectedOptionIdx;
  }
  return {
    questions,
    revealedIds: Array.from(revealedSet).sort((a, b) => a - b),
    selectedOptions
  };
}

function hideQuizQuestion(quizState, id) {
  const qid = Number(id);
  const questions = cloneQuizQuestions(quizState.questions);
  const revealedIds = (quizState.revealedIds || []).map(Number).filter((x) => x !== qid);
  const selectedOptions = Object.assign({}, quizState.selectedOptions || {});
  delete selectedOptions[qid];
  return {
    questions,
    revealedIds,
    selectedOptions
  };
}

function resetQuizState(quizState) {
  return {
    questions: cloneQuizQuestions(quizState && quizState.questions),
    revealedIds: [],
    selectedOptions: {}
  };
}

function pickRandomUnrevealedQuestion(quizState) {
  const revealedSet = new Set((quizState.revealedIds || []).map(Number));
  const pool = (quizState.questions || []).filter((q) => !revealedSet.has(Number(q.id)));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function normalizeQuizState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.questions) || raw.questions.length === 0) {
    return createInitialQuizState(DEFAULT_QUIZ_QUESTIONS);
  }
  const questions = cloneQuizQuestions(raw.questions).map((q, idx) => ({
    ...q,
    id: idx + 1,
    question: q.question || DEFAULT_QUIZ_QUESTIONS[idx % DEFAULT_QUIZ_QUESTIONS.length].question,
    answer: q.answer || DEFAULT_QUIZ_QUESTIONS[idx % DEFAULT_QUIZ_QUESTIONS.length].answer
  }));
  const validIds = new Set(questions.map((q) => q.id));
  const revealedIds = Array.isArray(raw.revealedIds)
    ? Array.from(new Set(raw.revealedIds.map(Number).filter((id) => validIds.has(id)))).sort((a, b) => a - b)
    : [];
  const selectedOptions = {};
  if (raw.selectedOptions && typeof raw.selectedOptions === 'object') {
    Object.keys(raw.selectedOptions).forEach((k) => {
      const id = Number(k);
      const val = Number(raw.selectedOptions[k]);
      if (validIds.has(id) && Number.isInteger(val) && val >= 0) {
        selectedOptions[id] = val;
      }
    });
  }
  return {
    questions,
    revealedIds,
    selectedOptions
  };
}

module.exports = {
  DEFAULT_QUIZ_QUESTIONS,
  cloneQuizQuestions,
  createInitialQuizState,
  revealQuizQuestion,
  hideQuizQuestion,
  resetQuizState,
  pickRandomUnrevealedQuestion,
  normalizeQuizState
};
