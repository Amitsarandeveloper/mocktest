#!/usr/bin/env node
/**
 * Seed the local development database.
 *
 *   npm run db:setup
 *
 * Creates an admin, a demo student, a Mass Communication subject with topics,
 * a bilingual question bank and one published mock test.
 *
 * Demo accounts:
 *   admin@cuet.local   / Admin@12345
 *   student@cuet.local / Student@12345
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const prisma = new PrismaClient();

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

const TOPICS = [
  {
    name: "Communication Theory",
    description: "Models, theories and history of mass communication.",
  },
  {
    name: "Journalism",
    description: "Reporting, editing, news values and media ethics.",
  },
  {
    name: "Media Law & Ethics",
    description: "Press freedom, defamation, privacy and broadcasting regulation.",
  },
  {
    name: "Advertising & Public Relations",
    description: "Campaign planning, branding, PR tools and audience research.",
  },
  {
    name: "Film & Broadcasting",
    description: "Cinema, radio, television and digital streaming.",
  },
];

const QUESTIONS = [
  {
    topic: "Communication Theory",
    questionEn: "Who is regarded as the father of the modern mass communication model known as the SMCR model?",
    questionHi: "आधुनिक जनसंचार मॉडल SMCR मॉडल के जनक किसे माना जाता है?",
    options: [
      ["A", "Harold Lasswell", "हैरोल्ड लासवेल"],
      ["B", "David Berlo", "डेविड बर्लो"],
      ["C", "Wilbur Schramm", "विल्बर श्राम"],
      ["D", "Shannon and Weaver", "शैनन और वीवर"],
    ],
    correct: "B",
    solutionEn:
      "David K. Berlo proposed the SMCR (Source, Message, Channel, Receiver) model in 1960.",
    solutionHi:
      "डेविड के. बर्लो ने 1960 में SMCR (स्रोत, संदेश, माध्यम, प्राप्तकर्ता) मॉडल प्रस्तुत किया।",
  },
  {
    topic: "Communication Theory",
    questionEn: "The 'hypodermic needle' theory assumes that media messages have which kind of effect?",
    questionHi: "'हाइपोडर्मिक सुई' सिद्धांत मानता है कि मीडिया संदेशों का किस प्रकार का प्रभाव होता है?",
    options: [
      ["A", "A slow, long-term cultural effect", "धीमा, दीर्घकालिक सांस्कृतिक प्रभाव"],
      ["B", "A strong, immediate and direct effect", "तीव्र, तात्कालिक और सीधा प्रभाव"],
      ["C", "No effect at all", "कोई प्रभाव नहीं"],
      ["D", "An effect limited to children", "केवल बच्चों तक सीमित प्रभाव"],
    ],
    correct: "B",
    solutionEn:
      "The hypodermic needle (magic bullet) model treats audiences as passive receivers who are directly and immediately affected.",
    solutionHi:
      "हाइपोडर्मिक सुई (मैजिक बुलेट) मॉडल दर्शकों को निष्क्रिय प्राप्तकर्ता मानता है जो सीधे और तुरंत प्रभावित होते हैं।",
  },
  {
    topic: "Communication Theory",
    questionEn: "In the two-step flow of communication, opinion leaders mediate between:",
    questionHi: "संचार के दो-चरणीय प्रवाह में, राय नेताओं द्वारा किसके बीच मध्यस्थता की जाती है?",
    options: [
      ["A", "Government and judiciary", "सरकार और न्यायपालिका"],
      ["B", "Mass media and audiences", "जनसंचार माध्यम और दर्शक"],
      ["C", "Advertisers and agencies", "विज्ञापनदाता और एजेंसियां"],
      ["D", "Print media and radio only", "केवल प्रिंट मीडिया और रेडियो"],
    ],
    correct: "B",
    solutionEn:
      "Katz and Lazarsfeld argued that media messages reach audiences through opinion leaders in a two-step flow.",
    solutionHi:
      "काट्ज़ और लाज़ार्सफेल्ड ने तर्क दिया कि मीडिया संदेश राय नेताओं के माध्यम से दो-चरणीय प्रवाह में दर्शकों तक पहुँचते हैं।",
  },
  {
    topic: "Journalism",
    questionEn: "The term 'yellow journalism' is associated with which country's press history?",
    questionHi: "'पीली पत्रकारिता' (येलो जर्नलिज़्म) शब्द किस देश के प्रेस इतिहास से जुड़ा है?",
    options: [
      ["A", "United Kingdom", "यूनाइटेड किंगडम"],
      ["B", "France", "फ्रांस"],
      ["C", "United States", "संयुक्त राज्य अमेरिका"],
      ["D", "Japan", "जापान"],
    ],
    correct: "C",
    solutionEn:
      "Yellow journalism emerged in the late 19th century in the United States, associated with newspapers such as the New York World and New York Journal.",
    solutionHi:
      "पीली पत्रकारिता 19वीं सदी के अंत में संयुक्त राज्य अमेरिका में उभरी, जो न्यूयॉर्क वर्ल्ड और न्यूयॉर्क जर्नल जैसे समाचार पत्रों से जुड़ी थी।",
  },
  {
    topic: "Journalism",
    questionEn: "Which of the following is NOT a traditional news value?",
    questionHi: "निम्नलिखित में से कौन पारंपरिक समाचार मूल्य नहीं है?",
    options: [
      ["A", "Proximity", "निकटता"],
      ["B", "Timeliness", "समयसामयिकता"],
      ["C", "Prominence", "प्रमुखता"],
      ["D", "Profitability", "लाभप्रदता"],
    ],
    correct: "D",
    solutionEn:
      "Classic news values include proximity, timeliness, prominence, impact, novelty and conflict. Profitability is a business consideration, not a news value.",
    solutionHi:
      "पारंपरिक समाचार मूल्यों में निकटता, समयसामयिकता, प्रमुखता, प्रभाव, नवीनता और संघर्ष शामिल हैं। लाभप्रदता व्यावसायिक विचार है, समाचार मूल्य नहीं।",
  },
  {
    topic: "Journalism",
    questionEn: "An 'inverted pyramid' news structure places the most important information:",
    questionHi: "'उल्टा पिरामिड' समाचार संरचना में सबसे महत्वपूर्ण जानकारी कहाँ होती है?",
    options: [
      ["A", "At the end of the story", "खबर के अंत में"],
      ["B", "In the middle of the story", "खबर के मध्य में"],
      ["C", "At the beginning of the story", "खबर की शुरुआत में"],
      ["D", "Only in the headline", "केवल शीर्षक में"],
    ],
    correct: "C",
    solutionEn:
      "The inverted pyramid puts the lead — the most newsworthy facts — first, followed by details in decreasing order of importance.",
    solutionHi:
      "उल्टा पिरामिड सबसे महत्वपूर्ण तथ्यों (लीड) को सबसे पहले रखता है, उसके बाद घटते महत्व के क्रम में विवरण आते हैं।",
  },
  {
    topic: "Media Law & Ethics",
    questionEn: "Defamation involving spoken words is known as:",
    questionHi: "मौखिक शब्दों से किया गया मानहानि कहलाता है:",
    options: [
      ["A", "Libel", "लिबेल"],
      ["B", "Slander", "स्लैंडर"],
      ["C", "Sedition", "राजद्रोह"],
      ["D", "Contempt", "अवमानना"],
    ],
    correct: "B",
    solutionEn:
      "Slander is defamation in transient form such as speech, while libel is defamation in permanent form such as print.",
    solutionHi:
      "स्लैंडर अस्थायी रूप में मानहानि है जैसे भाषण, जबकि लिबेल स्थायी रूप जैसे मुद्रण में मानहानि है।",
  },
  {
    topic: "Media Law & Ethics",
    questionEn: "In India, the Press Council of India primarily safeguards:",
    questionHi: "भारत में, प्रेस काउंसिल ऑफ इंडिया मुख्य रूप से किसकी रक्षा करती है?",
    options: [
      ["A", "Freedom of the press and standards of journalism", "प्रेस की स्वतंत्रता और पत्रकारिता के मानक"],
      ["B", "Copyright of films", "फिल्मों का कॉपीराइट"],
      ["C", "Broadcast spectrum allocation", "प्रसारण स्पेक्ट्रम आवंटन"],
      ["D", "Advertising tariffs", "विज्ञापन दरें"],
    ],
    correct: "A",
    solutionEn:
      "The Press Council of India is a statutory body that protects press freedom and maintains standards of journalistic ethics.",
    solutionHi:
      "प्रेस काउंसिल ऑफ इंडिया एक सांविधिक निकाय है जो प्रेस की स्वतंत्रता की रक्षा करता है और पत्रकारिता नैतिकता के मानक बनाए रखता है।",
  },
  {
    topic: "Advertising & Public Relations",
    questionEn: "AIDA in advertising stands for Attention, Interest, Desire and:",
    questionHi: "विज्ञापन में AIDA का अर्थ है Attention, Interest, Desire और:",
    options: [
      ["A", "Action", "एक्शन"],
      ["B", "Audience", "ऑडियंस"],
      ["C", "Analysis", "एनालिसिस"],
      ["D", "Awareness", "अवेयरनेस"],
    ],
    correct: "A",
    solutionEn: "AIDA is Attention, Interest, Desire, Action — a classic hierarchy-of-effects model.",
    solutionHi: "AIDA का अर्थ है Attention, Interest, Desire, Action — एक पारंपरिक प्रभाव-पदानुक्रम मॉडल।",
  },
  {
    topic: "Advertising & Public Relations",
    questionEn: "A press release is primarily a tool of:",
    questionHi: "प्रेस रिलीज़ मुख्य रूप से किसका साधन है?",
    options: [
      ["A", "Advertising", "विज्ञापन"],
      ["B", "Public relations", "जनसंपर्क"],
      ["C", "Circulation", "प्रसार"],
      ["D", "Broadcast regulation", "प्रसारण नियमन"],
    ],
    correct: "B",
    solutionEn:
      "A press release is a public relations tool used to share newsworthy information with journalists.",
    solutionHi:
      "प्रेस रिलीज़ एक जनसंपर्क साधन है जिसका उपयोग पत्रकारों के साथ समाचार योग्य जानकारी साझा करने के लिए किया जाता है।",
  },
  {
    topic: "Film & Broadcasting",
    questionEn: "Which Indian film is widely recognised as the first full-length feature film?",
    questionHi: "कौन सी भारतीय फिल्म व्यापक रूप से पहली पूर्ण-लंबाई वाली फीचर फिल्म मानी जाती है?",
    options: [
      ["A", "Alam Ara", "आलम आरा"],
      ["B", "Raja Harishchandra", "राजा हरिश्चंद्र"],
      ["C", "Kisan Kanya", "किसान कन्या"],
      ["D", "Mother India", "मदर इंडिया"],
    ],
    correct: "B",
    solutionEn:
      "Dadasaheb Phalke's Raja Harishchandra (1913) is regarded as India's first full-length feature film.",
    solutionHi:
      "दादासाहेब फाल्के की राजा हरिश्चंद्र (1913) को भारत की पहली पूर्ण-लंबाई वाली फीचर फिल्म माना जाता है।",
  },
  {
    topic: "Film & Broadcasting",
    questionEn: "In television production, a 'cue' indicates:",
    questionHi: "टेलीविज़न निर्माण में, 'क्यू' (cue) क्या दर्शाता है?",
    options: [
      ["A", "A signal to begin an action or segment", "कार्य या खंड शुरू करने का संकेत"],
      ["B", "A type of camera lens", "एक प्रकार का कैमरा लेंस"],
      ["C", "A soundproofing material", "ध्वनिरोधी सामग्री"],
      ["D", "A script revision", "स्क्रिप्ट संशोधन"],
    ],
    correct: "A",
    solutionEn:
      "A cue is a signal — verbal, visual or electronic — that tells talent or crew to start, change or stop an action.",
    solutionHi:
      "क्यू एक संकेत है — मौखिक, दृश्य या इलेक्ट्रॉनिक — जो कलाकारों या कर्मचारियों को कार्रवाई शुरू, बदलने या रोकने का निर्देश देता है।",
  },
];

async function main() {
  const adminPassword = await hashPassword("Admin@12345");
  const studentPassword = await hashPassword("Student@12345");

  const admin = await prisma.user.upsert({
    where: { email: "admin@cuet.local" },
    update: { role: "ADMIN", passwordHash: adminPassword },
    create: {
      email: "admin@cuet.local",
      name: "Admin",
      role: "ADMIN",
      passwordHash: adminPassword,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: "student@cuet.local" },
    update: { role: "STUDENT", passwordHash: studentPassword },
    create: {
      email: "student@cuet.local",
      name: "Demo Student",
      role: "STUDENT",
      passwordHash: studentPassword,
    },
  });

  const subject = await prisma.subject.upsert({
    where: { name: "Mass Communication" },
    update: {},
    create: {
      name: "Mass Communication",
      code: "MC",
      description: "CUET PG Mass Communication syllabus.",
    },
  });

  const topicIds = new Map();
  for (const topic of TOPICS) {
    const existing = await prisma.topic.findFirst({
      where: { name: topic.name, subjectId: subject.id },
    });
    const record =
      existing ??
      (await prisma.topic.create({
        data: { name: topic.name, description: topic.description, subjectId: subject.id },
      }));
    topicIds.set(topic.name, record.id);
  }

  const exam = await prisma.exam.upsert({
    where: { id: "seed-exam-mass-comm" },
    update: {},
    create: {
      id: "seed-exam-mass-comm",
      title: "CUET PG Mass Communication",
      course: "Mass Communication",
      durationMin: 120,
      positiveMarks: 1,
      negativeMarks: 0,
      unattemptedMarks: 0,
      markingPolicy: "question",
      language: "both",
      subjectId: subject.id,
    },
  });

  const seededQuestions = [];
  for (const [index, item] of QUESTIONS.entries()) {
    const id = `seed-question-${index + 1}`;
    const question = await prisma.question.upsert({
      where: { id },
      update: {
        questionEn: item.questionEn,
        questionHi: item.questionHi,
        solutionEn: item.solutionEn,
        solutionHi: item.solutionHi,
        topicId: topicIds.get(item.topic),
        examId: exam.id,
        status: "APPROVED",
        approvalStatus: "APPROVED",
        importStatus: "COMPLETED",
      },
      create: {
        id,
        questionType: "MULTIPLE_CHOICE",
        questionEn: item.questionEn,
        questionHi: item.questionHi,
        solutionEn: item.solutionEn,
        solutionHi: item.solutionHi,
        positiveMarks: 1,
        negativeMarks: 0,
        status: "APPROVED",
        approvalStatus: "APPROVED",
        importStatus: "COMPLETED",
        difficulty: index % 3 === 0 ? "easy" : index % 3 === 1 ? "medium" : "hard",
        topicId: topicIds.get(item.topic),
        examId: exam.id,
        options: {
          create: item.options.map(([key, textEn, textHi], order) => ({
            optionKey: key,
            optionTextEn: textEn,
            optionTextHi: textHi,
            isCorrect: key === item.correct,
            order,
          })),
        },
      },
    });

    // Keep option correctness in sync on re-seed.
    for (const [key, textEn, textHi] of item.options) {
      await prisma.questionOption.upsert({
        where: { questionId_optionKey: { questionId: question.id, optionKey: key } },
        update: { optionTextEn: textEn, optionTextHi: textHi, isCorrect: key === item.correct },
        create: {
          questionId: question.id,
          optionKey: key,
          optionTextEn: textEn,
          optionTextHi: textHi,
          isCorrect: key === item.correct,
        },
      });
    }

    seededQuestions.push(question);
  }

  const mockTest = await prisma.mockTest.upsert({
    where: { id: "seed-mock-test-1" },
    update: {
      title: "Mass Communication Full Mock Test 1",
      isPublished: true,
      totalQuestions: seededQuestions.length,
      maxMarks: seededQuestions.length,
    },
    create: {
      id: "seed-mock-test-1",
      title: "Mass Communication Full Mock Test 1",
      description:
        "A full-length CUET PG Mass Communication practice test covering theory, journalism, media law, PR and broadcasting.",
      examId: exam.id,
      durationMin: 120,
      totalQuestions: seededQuestions.length,
      maxMarks: seededQuestions.length,
      positiveMarks: 1,
      negativeMarks: 0,
      unattemptedMarks: 0,
      markingPolicy: "question",
      language: "both",
      isPublished: true,
    },
  });

  for (const [position, question] of seededQuestions.entries()) {
    await prisma.mockTestQuestion.upsert({
      where: { id: `seed-mtq-${position + 1}` },
      update: {
        mockTestId: mockTest.id,
        questionId: question.id,
        position,
        positiveMarks: 1,
        negativeMarks: 0,
      },
      create: {
        id: `seed-mtq-${position + 1}`,
        mockTestId: mockTest.id,
        questionId: question.id,
        position,
        positiveMarks: 1,
        negativeMarks: 0,
      },
    });
  }

  console.log("Seed complete.");
  console.log(`  Admin:   ${admin.email} / Admin@12345`);
  console.log(`  Student: ${student.email} / Student@12345`);
  console.log(`  Mock test: ${mockTest.title} (${seededQuestions.length} questions)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
