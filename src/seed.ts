import type { AppData, CommentList, Subject } from './types';

const newId = () => crypto.randomUUID();

interface StarterSubject {
  /**
   * How the subject reads in a sentence. Set for subjects that get a proficiency level. Also used to
   * spot the old Proficiency section in saved data.
   */
  phrase?: string;
  /** Section title -> lines. */
  lists: Record<string, string[]>;
}

const bullets = (...items: string[]) => items.map((item) => `• ${item}`);

// Starter lines for a Grade 2/3 French Immersion class, in the teacher's own report card style.
// Comments are written in English. Content follows the Grade 2 and 3 BC curriculum.
//
// Subject comments use this layout, which matches SD61's descriptive feedback:
//   This term      a sentence about what the class did (no name)
//   Is able to     "{name} is able to:" then bullets (what the student can do)
//   Working on     "{name} is working on:" then bullets (what they are working towards)
//   Moving forward next steps and how they will be supported
// A line ending in ":" or starting with "• " goes on its own line (see appendLine in text.ts).
// {their}, {them} and {themselves} become the student's pronouns.
const STARTER: Record<string, StarterSubject> = {
  'Main Comment': {
    // The overall comment. Not graded.
    lists: {
      Opening: [
        'It has been wonderful getting to know {name} over the last few months.',
        'It has been wonderful to watch {name} continue to grow this term.',
      ],
      'Who they are': [
        '{name} is a kind, helpful and attentive student.',
        '{name} is a kind and helpful student with an excitement for learning.',
        '{name} is a kind, energetic and curious learner who engages in our learning with a positive attitude.',
        '{name} is a kind and joyful presence in our classroom.',
        '{name} is a leader in the classroom when it comes to kindness and helping others.',
        '{name} is a leader in the classroom when it comes to speaking in French.',
        '{name} has been taking risks with French in the classroom and has seen huge growth because of it.',
      ],
      Academically: [
        'Academically, {name} is a curious learner who often puts up {their} hand to share {their} ideas.',
        'Academically, {name} is a curious learner who sometimes puts up {their} hand to share {their} ideas.',
        '{name} works well both collaboratively and independently without the need for reminders.',
        '{name} works well both collaboratively and independently, with few reminders to stay on task.',
        '{name} works well with others and is working on staying on task during independent work time.',
        '{name} takes time to complete work to the best of {their} ability and pays close attention to details.',
        '{name} perseveres through challenges and asks for help when needed.',
        '{name} is working on slowing down and taking {their} time to complete work carefully.',
        '{name} is working on listening actively and putting up {their} hand to share.',
        '{name} is working on staying focused during learning time and transitions.',
        '{name} is building the confidence to share {their} ideas more often.',
      ],
      Socially: [
        'Socially, {name} is kind and inclusive towards everyone.',
        'Socially, {name} gets along well with peers and enjoys a variety of play.',
        '{name} plays with others in a calm, safe and respectful way.',
        '{name} speaks up for what {name} thinks is fair and right.',
        '{name} is working on resolving conflicts with peers in a healthy way.',
        '{name} is working on being flexible and compromising when playing with others.',
      ],
      Emotionally: [
        'Emotionally, {name} is able to express {themselves} in a safe and calm way.',
        '{name} can identify different emotions and express them in a healthy way.',
        '{name} is working on noticing big feelings early and using calming tools.',
        '{name} finds co-regulating with an adult helpful when big emotions arise.',
        '{name} is building resilience when facing tasks that feel difficult.',
        '{name} is learning tools to manage worries.',
      ],
      Closing: [
        'Bravo, {name}! I hope you feel so proud of all of your hard work and growth so far this year!',
        'Bravo, {name}! I hope you feel so proud of all of your hard work and growth this year!',
        'Je suis fière de toi.',
        'Continue ton beau travail!',
      ],
    },
  },
  Français: {
    phrase: 'French',
    lists: {
      'This term': [
        'This term, students strengthened their French skills through a variety of reading, writing, comprehension and oral activities.',
      ],
      'Is able to': [
        '{name} is able to:',
        'Writing:',
        ...bullets(
          'Write simple sentences using sentence starters',
          'Leave spaces between words',
          'Use capital letters and periods correctly',
          'Spell familiar words correctly',
          'Use correct word order in sentences',
          'Add details using known vocabulary',
          'Write a short story with a beginning, middle and end',
          'Use classroom resources, such as word walls, to support writing',
          'Write legibly',
        ),
        'Reading:',
        ...bullets(
          'Read most heart words with confidence',
          'Identify letter sounds and complex sounds (ou, on, an, eau, oi, ch)',
          'Blend sounds to read new words',
          'Use strategies to decode unfamiliar words (tapping, chunking, sounding out)',
          'Read simple texts with growing fluency and expression',
        ),
        'Comprehension:',
        ...bullets(
          'Retell the events of a story in order',
          "Answer questions about a text (qui, quoi, où, quand, pourquoi)",
          'Make predictions and connections while reading',
        ),
        'Oral:',
        ...bullets(
          'Use French to communicate with the teacher and peers',
          "Ask questions using 'est-ce que'",
          'Understand classroom instructions without translation',
          'Take part in a simple conversation with a peer',
          'Share ideas in French using full sentences',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        'Writing:',
        ...bullets(
          'Placing punctuation consistently and accurately',
          'Writing all letters in the correct direction',
          'Improving neatness, such as consistent letter size',
          'Adding more detail to written work',
        ),
        'Reading:',
        ...bullets(
          'Reading with more fluency and expression',
          'Telling the letters b and d apart',
          'Decoding longer and more complex words',
        ),
        'Comprehension:',
        ...bullets('Retelling the events of a story in more detail'),
        'Oral:',
        ...bullets('Speaking more French throughout the day'),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to build French vocabulary to support reading, writing and speaking.',
        'In reading, {name} will continue to use strategies to decode unfamiliar words and build fluency.',
        'In writing, {name} will work on longer pieces and stronger writing conventions.',
        'As {their} language skills grow, {name} will express {themselves} with more confidence in French.',
        "Reading French books together at home, even for a few minutes, will support {name}'s learning.",
      ],
    },
  },
  'English Language Arts': {
    phrase: 'English Language Arts',
    lists: {
      'This term': ['This term, students built their reading and writing skills in English.'],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Read grade-level texts with fluency and expression',
          'Use strategies such as predicting and visualizing to understand stories',
          'Retell the main events of a story in order',
          'Make connections between stories and personal experiences',
          'Write sentences with capital letters and periods',
          'Spell common words correctly',
          'Share ideas clearly during class discussions',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets(
          'Applying English spelling patterns',
          'Adding detail to written work',
          'Reading with expression',
          'Using punctuation consistently',
        ),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to build reading fluency and add detail to written work.',
        "Reading aloud together at home, in English or French, will support {name}'s learning.",
      ],
    },
  },
  Math: {
    phrase: 'math',
    lists: {
      'This term': [
        'This term, students used games, hands-on materials and practice pages to build their math skills on their own and with others.',
        'This term, students worked on place value, addition and subtraction, and reading and creating graphs.',
      ],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Read, write and order numbers to 100',
          'Read, write and order numbers to 1000',
          'Show numbers in different ways using place value (hundreds, tens and ones)',
          'Recall addition and subtraction facts to 20',
          'Add and subtract numbers within 100 using different strategies',
          'Add and subtract numbers within 1000',
          'Use mental math strategies such as making 10 and doubles',
          'Estimate reasonably',
          'Use ten frames, base ten blocks and number lines to solve problems',
          'Understand multiplication as equal groups',
          'Describe, extend and create patterns',
          'Count coins and make amounts of money',
          'Measure length using centimetres and metres',
          'Create and read simple graphs to answer questions',
          'Explain math thinking using pictures, numbers and words',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets(
          'Building fluency with addition and subtraction facts',
          'Regrouping when adding and subtracting',
          'Explaining how an answer was found',
          'Representing math thinking in more than one way',
          'Checking work for accuracy',
        ),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to build computational fluency and strengthen foundational math facts.',
        'Moving forward, {name} will continue to strengthen mental math skills and build confidence with larger numbers.',
        '{name} will continue to use math materials and drawings to show and explain {their} thinking.',
        'Playing card and dice games at home will help {name} practise math facts.',
      ],
    },
  },
  Science: {
    phrase: 'science',
    lists: {
      'This term': [
        'This term, students made predictions and observations during hands-on investigations.',
        'This term, students explored life cycles and how living things adapt to their environment.',
        'This term, students investigated how materials can change, including changes of state.',
      ],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Make simple predictions before an investigation',
          'Make and record careful observations',
          'Compare results with predictions',
          'Share observations with peers using pictures and words',
          'Use tools safely to observe and measure',
          'Describe the life cycle of a plant or animal',
          'Explain how materials can change (melting, freezing, mixing)',
          'Describe why water is important to living things',
          'Sort and classify living things',
          'Explain how wind, water and ice change the land',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets(
          'Explaining the reasons behind predictions',
          'Recording observations with more detail',
          'Using science vocabulary to share ideas',
        ),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to explore the natural world with curiosity.',
        'Moving forward, {name} will make more detailed predictions, observations and connections.',
        "Exploring outside together and talking about what you notice will support {name}'s curiosity.",
      ],
    },
  },
  'Social Studies': {
    phrase: 'social studies',
    lists: {
      'This term': [
        'This term, students explored diverse cultures and traditions through guest presentations and hands-on activities.',
        'This term, students learned about our local community and the roles people play in it.',
        'This term, students learned about local First Peoples and their connection to the land.',
      ],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Ask questions to better understand cultures, traditions and backgrounds',
          'Engage in new experiences to broaden cultural awareness',
          'Show respect and appreciation for diverse cultures and backgrounds',
          'Describe how people in a community help one another',
          'Explain the difference between needs and wants',
          'Read and create simple maps',
          'Share learning about local First Peoples with respect',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets(
          'Asking thoughtful questions',
          'Making connections between past and present',
          'Considering the perspectives of others',
        ),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to explore diverse backgrounds to better understand the perspectives and lived experiences of others.',
        'Moving forward, {name} will continue to ask thoughtful questions and make connections between past and present.',
        "Talking at home about family stories and traditions will support {name}'s learning.",
      ],
    },
  },
  'Arts Education': {
    phrase: 'arts education',
    lists: {
      'This term': [
        'This term, students worked with a variety of materials to practise different techniques and styles in visual art.',
        'This term, students explored music, drama and dance through songs, games and movement.',
      ],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Use materials as they were intended',
          'Use different techniques and materials to create art',
          'Follow directions during guided art projects',
          'Express creativity during free art time',
          "Observe and appreciate classmates' artwork",
          'Explore music and movement with confidence',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets('Taking time to add detail', 'Cutting and gluing with more precision', 'Sharing ideas about artwork'),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to explore {their} creativity and add more detail to {their} artwork.',
        'With continued practice, {name} will be able to create more detailed and complex pieces of art.',
      ],
    },
  },
  'Physical and Health Education': {
    phrase: 'physical and health education',
    lists: {
      'This term': [
        'This term, students worked on their mental, emotional and physical well-being through mindfulness, calming strategies and positive self-talk.',
        'In P.E., students built their movement skills through games and units such as yoga and basketball.',
      ],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Play safely by listening to instructions and handling equipment with care',
          'Participate fairly and be a good sport',
          'Share how the body changes when active',
          'Show growing ball-handling and movement skills',
          'Use calming strategies such as deep breathing',
          'Use positive self-talk',
          'Name different emotions and how they feel',
          'Stay focused and keep trying when tasks feel challenging',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets(
          'Using calming strategies independently',
          'Following game rules and taking turns',
          'Building resilience when tasks feel hard',
        ),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to explore ways to support {their} mental, emotional and physical well-being.',
        'Moving forward, {name} will work on making choices that support {their} well-being independently.',
        "Active play outside at home will support {name}'s movement skills.",
      ],
    },
  },
  'Career Education': {
    phrase: 'career education',
    lists: {
      'This term': ['This term, students talked about their strengths, set goals and learned about jobs in our community.'],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Name personal strengths and interests',
          'Set a simple learning goal',
          'Work respectfully with others toward a shared goal',
          'Describe jobs people do at school and in the community',
          'Take care of classroom jobs responsibly',
        ),
      ],
      'Working on': ['{name} is working on:', ...bullets('Checking progress toward goals', 'Keeping materials organized')],
      'Moving forward': [
        'Moving forward, {name} will continue to set goals and reflect on {their} growth.',
        'Talking at home about what {name} is good at will support confidence and goal setting.',
      ],
    },
  },
  ADST: {
    phrase: 'applied design, skills and technologies',
    lists: {
      'This term': ['This term, students designed, built and tested projects using a variety of materials.'],
      'Is able to': [
        '{name} is able to:',
        ...bullets(
          'Come up with creative ideas',
          'Choose materials and tools to make a design',
          'Use tools and materials safely',
          'Test a design and make changes to improve it',
          'Share a finished design and explain the thinking behind it',
        ),
      ],
      'Working on': [
        '{name} is working on:',
        ...bullets("Trying again when a design doesn't work", 'Building on the ideas of others'),
      ],
      'Moving forward': [
        'Moving forward, {name} will continue to test and improve {their} designs.',
        "Building with blocks, boxes or recycled materials at home will support {name}'s design thinking.",
      ],
    },
  },
};

/** The Proficiency section older versions put in each subject. The level now has its own picker. */
function proficiencyLines(phrase: string): string[] {
  return [
    `{name} is Emerging in ${phrase}, showing an initial understanding of the concepts and skills we have explored.`,
    `{name} is Developing in ${phrase}, showing a partial understanding of the concepts and skills we have explored.`,
    `{name} is Proficient in ${phrase}, showing a complete understanding of the concepts and skills we have explored.`,
    `{name} is Extending in ${phrase}, showing a sophisticated understanding of the concepts and skills we have explored.`,
  ];
}

/** A starter subject matched by name, ignoring case. Undefined for subjects the teacher added. */
function findStarter(subjectName: string): StarterSubject | undefined {
  const key = subjectName.trim().toLowerCase();
  return Object.entries(STARTER).find(([name]) => name.toLowerCase() === key)?.[1];
}

/** Whether a starter subject gets a proficiency level. */
export function starterGraded(subjectName: string): boolean | undefined {
  const starter = findStarter(subjectName);
  return starter && Boolean(starter.phrase);
}

/** The old Proficiency section lines for a starter subject. */
export function oldProficiencyLines(subjectName: string): string[] | undefined {
  const phrase = findStarter(subjectName)?.phrase;
  return phrase ? proficiencyLines(phrase) : undefined;
}

function toLists(subjectId: string, starter: StarterSubject): CommentList[] {
  return Object.entries(starter.lists).map(([title, lines]) => ({
    id: newId(),
    subjectId,
    title,
    items: lines.map((text) => ({ id: newId(), text })),
  }));
}

/** Fresh starter sections for an existing subject, matched by name. Undefined for subjects the teacher added. */
export function starterListsFor(subject: Subject): CommentList[] | undefined {
  const starter = findStarter(subject.name);
  return starter && toLists(subject.id, starter);
}

function buildSubject(subjectName: string, starter: StarterSubject): { subject: Subject; lists: CommentList[] } {
  const subject: Subject = { id: newId(), name: subjectName, graded: Boolean(starter.phrase) };
  return { subject, lists: toLists(subject.id, starter) };
}

/** A starter subject with its sections, by exact name. Used to add new starter subjects to saved data. */
export function createStarterSubject(subjectName: string): { subject: Subject; lists: CommentList[] } | undefined {
  const starter = STARTER[subjectName];
  return starter && buildSubject(subjectName, starter);
}

/** Starting tone notes for the AI. The teacher can edit them in Settings. */
export const DEFAULT_AI_STYLE = `- Use warm, encouraging, accessible language, written by me, the teacher.
- Write so a Grade 6 student could read and understand it: short sentences and everyday words.
- Keep it polished and professional. Simple does not mean casual: no slang. Only use an exclamation mark where I already have one.
- Avoid education jargon (for example "demonstrates proficiency in", "leverages", "metacognitive"). Keep BC terms like Proficient and Communication.`;

export function createSeedData(): AppData {
  const built = Object.entries(STARTER).map(([name, starter]) => buildSubject(name, starter));
  return {
    version: 6,
    subjects: built.map((b) => b.subject),
    lists: built.flatMap((b) => b.lists),
    students: [],
    comments: {},
    levels: {},
    done: {},
    pastTerms: [],
    settings: { charLimit: 1000, aiStyle: DEFAULT_AI_STYLE },
  };
}
