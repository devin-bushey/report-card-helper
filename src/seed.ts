import type { AppData, CommentList, SectionKind, Subject } from './types';

const newId = () => crypto.randomUUID();

interface StarterSection {
  title: string;
  kind: SectionKind;
  intro: string[];
  lines: string[];
}

interface StarterSubject {
  /**
   * How the subject reads in a sentence. Set for subjects that get a proficiency level. Also used to
   * spot the old Proficiency section in saved data.
   */
  phrase?: string;
  sections: StarterSection[];
}

const sentences = (title: string, lines: string[]): StarterSection => ({ title, kind: 'sentences', intro: [], lines });
const paragraph = (title: string, lines: string[]): StarterSection => ({ title, kind: 'paragraph', intro: [], lines });
const list = (title: string, intro: string[], lines: string[]): StarterSection => ({
  title,
  kind: 'list',
  intro,
  lines,
});

const ABLE = '{name} is able to:';
const WORKING = '{name} is working on:';

/**
 * One bank line that adds a whole list: an intro line, then short labels like "Writing:" each
 * followed by bullets. Pass bullets alone for a list with no labels.
 */
const ready = (intro: string, groups: Record<string, string[]> | string[]) =>
  [
    intro,
    ...(Array.isArray(groups)
      ? groups.map((b) => `• ${b}`)
      : Object.entries(groups).flatMap(([label, bullets]) => [label, ...bullets.map((b) => `• ${b}`)])),
  ].join('\n');

// Starter lines for a Grade 2/3 French Immersion class, in the teacher's own report card style.
// Comments are written in English. Content follows the Grade 2 and 3 BC curriculum.
//
// The Main Comment is one flowing paragraph. Subject comments follow SD61's descriptive feedback:
//   This term      what the class did (no name), its own paragraph
//   Is able to     a bulleted list under "{name} is able to:" (what the student can do)
//   Working on     a bulleted list under "{name} is working on:" (what they are working towards)
//   Moving forward next steps and how they will be supported, its own paragraph
// {their}, {them} and {themselves} become the student's pronouns.
const STARTER: Record<string, StarterSubject> = {
  'Main Comment': {
    sections: [
      sentences('Opening', [
        'It has been wonderful getting to know {name} over the last few months.',
        'It has been wonderful to watch {name} continue to grow this term.',
      ]),
      sentences('Who they are', [
        '{name} is a kind, helpful and attentive student who is a leader in the classroom.',
        '{name} is often the first to help {their} teacher or peers when in need!',
        '{name} is a kind and helpful student with an excitement for learning.',
        '{name} is a kind, energetic and curious learner who actively engages in our learning with a positive attitude.',
        '{name} is a kind, helpful and joyful presence to have in the classroom.',
        '{name} is a kind, considerate and helpful student who always does {their} best.',
        '{name} is a kind and helpful student who consistently puts in {their} best effort.',
        '{name} is a kind and helpful student with a big imagination.',
        '{name} is a leader in the classroom when it comes to kindness, classroom engagement and speaking in French.',
        '{name} is a leader in the classroom, especially when it comes to speaking in French!',
        '{name} has been taking risks when it comes to using French in the classroom and has seen huge growth because of it!',
        '{name} is a leader in the classroom when it comes to helping others, and I would love to see {them} grow into a leader when it comes to speaking in French.',
      ]),
      sentences('Academically', [
        'Academically, {name} is a curious learner who often lifts up {their} hand to share {their} thinking.',
        'Academically, {name} is a curious learner who sometimes lifts up {their} hand to share {their} thinking.',
        'Academically, {name} is an inquisitive learner who loves to share {their} thoughts and ideas.',
        'Academically, {name} is eager to share {their} ideas and is working on building active listening skills and remembering to lift up {their} hand.',
        '{name} works well both collaboratively and independently without the need for reminders or redirection.',
        '{name} works well both collaboratively and independently with minimal need for reminders to stay on task.',
        '{name} is able to work well both collaboratively and independently, but sometimes needs reminders to refocus.',
        '{name} collaborates well with others and is working on staying on task and not socializing during independent work time.',
        '{name} is working towards maintaining focus during work time and transitions.',
        '{name} is continuing to work on lifting up {their} hand and not blurting out questions, comments or answers.',
        '{name} is able to smoothly transition into learning activities and follow instructions.',
        '{name} takes time to complete work to the best of {their} ability and pays close attention to details.',
        '{name} is quick to grasp new material and does {their} best on all assignments.',
        '{name} always tries {their} best and perseveres through challenges.',
        '{name} will do {their} best to problem solve independently and will ask for help when needed.',
        '{name} is working on remembering that slowing down and taking {their} time is better than rushing to finish first.',
        '{name} seeks help when needed and is working on building resilience to work through difficult moments.',
        '{name} is building the confidence to express {themselves} more.',
        '{name} benefits from having some extra time during transitions and assignments.',
      ]),
      sentences('Socially', [
        'Socially, {name} is kind and inclusive towards everyone.',
        'Socially, {name} gets along well with peers and is inclusive of everyone.',
        '{name} is able to play in a calm, safe and respectful manner with others.',
        '{name} enjoys a variety of play and can easily compromise with others.',
        '{name} is very justice oriented and will speak up for what is right.',
        '{name} often gravitates towards parallel play rather than interactive play.',
        '{name} is working on resolving conflicts during playtime in a healthy way.',
        '{name} is working towards being flexible when collaborating and compromising with others.',
      ]),
      sentences('Emotionally', [
        'Emotionally, {name} is able to express {themselves} in a safe and calm manner.',
        '{name} is able to identify different emotions that may come up and express them in a healthy way.',
        'Emotionally, {name} is able to regulate {their} emotions most of the time and finds co-regulating with an adult helpful when big emotions arise.',
        '{name} is working on noticing {their} feelings earlier and asking for help or using calming tools before emotions become too big.',
        '{name} is working on building emotional resilience when faced with a task that feels difficult.',
        '{name} is working on managing some worries and building tools to do so.',
        "{name} is working on building tools to self-regulate so that big emotions don't become a barrier to learning.",
        'With continued encouragement, practice and support, {name} will grow more confident in problem-solving and managing big feelings.',
      ]),
      sentences('Closing', [
        'Bravo, {name}! I hope you feel so proud of all of your hard work and growth so far this year! Je suis fière de toi.',
        'Bravo, {name}! I hope you feel so proud of all of your hard work and growth this year!',
        'Je suis fière de toi.',
      ]),
    ],
  },
  Français: {
    phrase: 'French',
    sections: [
      paragraph('This term', [
        'This term, students strengthened their French language skills by engaging in a variety of reading, writing, comprehension and oral activities.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, {
          'Writing:': [
            'Apply finger spaces between words',
            'Write simple sentences using provided sentence stems',
            'Write legibly',
          ],
          'Reading:': [
            'Accurately identify individual letter sounds',
            'Confidently blend phonemes to form a word (ex. m-on = mon)',
            'Consistently decode simple words (ex. la, pal, papu)',
          ],
        }),
        ready(ABLE, {
          'Writing:': ['Take risks and add details using known vocabulary', 'Try out different sentence structures'],
          'Reading:': [
            'Read simple texts with growing fluency and expression',
            'Use reading strategies to decode unfamiliar words (tapping, chunking, stretching/sounding out)',
          ],
          'Oral:': ['Have a simple, structured conversation with a peer'],
        }),
        ready(WORKING, {
          'Writing:': [
            'Consistently and accurately placing punctuation in sentences',
            'Adding more detail to written work',
          ],
          'Reading:': ['Improving fluency and expression when reading', 'Telling the letters b and d apart'],
        }),
        ready(WORKING, {
          'Writing:': [
            'Consistently writing all letters in the correct direction',
            'Improving neatness (such as consistent letter size)',
          ],
          'Reading:': ['Moving away from guessing words based on the first sound'],
          'Oral:': ['Increasing French spoken throughout the day'],
        }),
      ]),
      list(
        'Is able to: Writing',
        [ABLE, 'Writing:'],
        [
          'Draw a picture that accurately depicts the writing',
          'Apply finger spaces between words',
          'Write simple sentences using provided sentence stems',
          'Spell some words with familiar sounds correctly',
          'Mostly apply capital and lower case letters correctly',
          'Consistently and independently use correct word order in sentences',
          'Use provided resources to create a piece of writing',
          'Take risks and add details using known vocabulary',
          'Try out different sentence structures',
          'Write legibly',
        ],
      ),
      list(
        'Is able to: Reading',
        [ABLE, 'Reading:'],
        [
          'Confidently identify most heart words',
          'Accurately identify individual letter sounds',
          'Accurately identify complex sounds such as ou, au, eau, qu and ch',
          'Quickly identify the first sound of a word when it is given orally',
          'Confidently blend phonemes to form a word (ex. m-on = mon)',
          'Segment words into individual phonemes (ex. chapeau = ch-a-p-eau)',
          'Use reading strategies to decode unfamiliar words (tapping, chunking, stretching/sounding out)',
          'Consistently decode simple words (ex. la, pal, papu)',
          'Read simple texts with growing fluency and expression',
        ],
      ),
      list(
        'Is able to: Comprehension',
        [ABLE, 'Comprehension:'],
        [
          'Order events (first, then, next)',
          "Orally answer questions about a text such as 'qui', 'combien', 'qu'est-ce que c'est' and 'où'",
          'Retell the events of a story',
        ],
      ),
      list(
        'Is able to: Oral',
        [ABLE, 'Oral:'],
        [
          'Use some French to communicate with the teacher and peers',
          "Use 'est-ce que' to form questions",
          'Understand simple instructions and requests without the need for translation',
          'Have a simple, structured conversation with a peer',
        ],
      ),
      list(
        'Working on: Writing',
        [WORKING, 'Writing:'],
        [
          'Consistently and accurately placing punctuation in sentences',
          'Consistently writing all letters in the correct direction',
          'Improving neatness (such as consistent letter size)',
          'Adding more detail to written work',
        ],
      ),
      list(
        'Working on: Reading',
        [WORKING, 'Reading:'],
        [
          'Improving fluency and expression when reading',
          'Telling the letters b and d apart',
          'Decoding longer and more complex words',
          'Moving away from guessing words based on the first sound',
        ],
      ),
      list(
        'Working on: Comprehension',
        [WORKING, 'Comprehension:'],
        ['Retelling the events of stories in more detail'],
      ),
      list('Working on: Oral', [WORKING, 'Oral:'], ['Increasing French spoken throughout the day']),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to develop {their} vocabulary to support {their} writing, reading, comprehension and oral French abilities.',
        'In writing, {name} will use provided resources to create meaningful pieces, develop longer and more complex stories, and improve {their} writing conventions.',
        'In reading, {name} will continue to apply strategies to decode unfamiliar words, strengthen {their} recognition of heart words, and improve {their} reading fluency.',
        'As {their} language skills grow, {name} will further develop {their} comprehension and {their} ability to express {themselves} confidently in French.',
        "Reading French books together at home, even for a few minutes, will support {name}'s learning.",
      ]),
    ],
  },
  'English Language Arts': {
    phrase: 'English Language Arts',
    sections: [
      paragraph('This term', ['This term, students built their reading and writing skills in English.']),
      paragraph('Ready-made lists', [
        ready(ABLE, {
          'Reading:': [
            'Read grade-level texts with fluency and expression',
            'Retell the main events of a story in order',
          ],
          'Writing:': ['Write sentences with capital letters and periods', 'Spell common words correctly'],
        }),
        ready(WORKING, {
          'Reading:': ['Reading with expression'],
          'Writing:': ['Applying English spelling patterns', 'Adding detail to written work'],
        }),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Read grade-level texts with fluency and expression',
          'Use strategies such as predicting and visualizing to understand stories',
          'Retell the main events of a story in order',
          'Make connections between stories and personal experiences',
          'Write sentences with capital letters and periods',
          'Spell common words correctly',
          'Share ideas clearly during class discussions',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        [
          'Applying English spelling patterns',
          'Adding detail to written work',
          'Reading with expression',
          'Using punctuation consistently',
        ],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to build reading fluency and add detail to written work.',
        "Reading aloud together at home, in English or French, will support {name}'s learning.",
      ]),
    ],
  },
  Math: {
    phrase: 'math',
    sections: [
      paragraph('This term', [
        'This term, students used games and worksheets to build their math skills both independently and collaboratively.',
        'They worked on place value, addition and subtraction, and learning how to read, create and interpret graphs.',
      ]),
      paragraph('Ready-made lists', [
        ready('{name} can:', [
          'Read, write and order numbers to 100',
          'Accurately complete addition and subtraction problems with numbers up to 20',
          'Use manipulatives to support addition and subtraction (number lines, counting chips, ten frames, base ten blocks)',
          'Create bar graphs based on provided information',
        ]),
        ready('{name} can:', [
          'Read, write and order numbers to 1000',
          'Add and subtract numbers within 100 using different strategies',
          'Show numbers in different ways using place value (hundreds, tens and ones)',
          'Gather information from a bar graph to answer questions',
        ]),
        ready(WORKING, [
          'Building fluency with addition and subtraction facts',
          'Regrouping when adding and subtracting',
        ]),
      ]),
      list(
        'Can',
        ['{name} can:'],
        [
          'Read, write and order numbers to 100',
          'Read, write and order numbers to 1000',
          'Write numbers in the correct direction and order',
          'Estimate reasonably',
          'Demonstrate a strong understanding of combinations that make 10',
          'Accurately complete addition and subtraction problems with numbers up to 20',
          'Add and subtract numbers within 100 using different strategies',
          'Add and subtract numbers within 1000',
          'Show numbers in different ways using place value (hundreds, tens and ones)',
          'Use manipulatives to support addition and subtraction (number lines, counting chips, ten frames, base ten blocks)',
          'Understand multiplication as equal groups',
          'Describe, extend and create patterns',
          'Count coins and make amounts of money',
          'Create bar graphs based on provided information',
          'Gather information from a bar graph to answer questions',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        [
          'Representing and communicating mathematical thinking in multiple ways',
          'Building fluency with addition and subtraction facts',
          'Regrouping when adding and subtracting',
          'Explaining how an answer was found',
        ],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to build {their} computational fluency and strengthen {their} foundational math facts.',
        '{name} will continue to strengthen {their} mental math skills and build confidence working with larger numbers.',
        'Playing card and dice games at home will help {name} practise math facts.',
      ]),
    ],
  },
  Science: {
    phrase: 'science',
    sections: [
      paragraph('This term', [
        'This term, students observed and took part in science experiments to practise making predictions and observations.',
        'This term, students noticed weather patterns as the seasons changed.',
        'This term, students explored life cycles and how living things adapt to their environment.',
        'This term, students investigated how materials can change, including changes of state.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Make simple predictions during science experiments',
          'Communicate observations made during science experiments',
          'Understand the relationship between weather and the seasons (precipitation, cloud cover, temperature)',
        ]),
        ready(WORKING, ['Explaining the reasons behind predictions', 'Recording observations with more detail']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Make simple predictions during science experiments',
          'Communicate observations made during science experiments',
          'Compare observations and predictions with peers',
          'Understand the relationship between weather and the seasons (precipitation, cloud cover, temperature)',
          'Understand how behavioural adaptations help animals survive in the wild (hibernation, camouflage)',
          'Describe the life cycle of a plant or animal',
          'Explain how materials can change (melting, freezing, mixing)',
          'Use tools safely to observe and measure',
          'Sort and classify living things',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        [
          'Explaining the reasons behind predictions',
          'Recording observations with more detail',
          'Using science vocabulary to share ideas',
        ],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to maintain {their} natural curiosity for exploring the world and the way it works.',
        '{name} will move towards conducting science experiments in small groups and making more complex predictions, observations and connections.',
      ]),
    ],
  },
  'Social Studies': {
    phrase: 'social studies',
    sections: [
      paragraph('This term', [
        'This term, students explored diverse cultures and backgrounds with the support of guest presentations and hands-on activities.',
        'This term, students learned about our local community and the roles people play in it.',
        'This term, students learned about local First Peoples and their connection to the land.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Be curious and ask questions to better understand various cultures, backgrounds and traditions',
          'Demonstrate respect and appreciation for diverse cultures and backgrounds',
          'Describe how people in a community help one another',
        ]),
        ready(WORKING, ['Asking thoughtful questions', 'Considering the perspectives of others']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Be curious and ask questions to better understand various cultures, backgrounds and traditions',
          'Engage in new experiences to broaden cultural awareness',
          'Demonstrate respect and appreciation for diverse cultures and backgrounds',
          'Describe how people in a community help one another',
          'Explain the difference between needs and wants',
          'Read and create simple maps',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        [
          'Asking thoughtful questions',
          'Making connections between past and present',
          'Considering the perspectives of others',
        ],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to explore diverse backgrounds to better understand the perspectives and lived experiences of others.',
        '{name} will continue to develop {their} ability to ask thoughtful questions and make meaningful connections between past and present.',
      ]),
    ],
  },
  'Arts Education': {
    phrase: 'arts education',
    sections: [
      paragraph('This term', [
        'This term, students worked with a variety of materials and mediums to practise various techniques and styles when creating visual art.',
        'This term, students explored music, drama and dance through songs, games and movement.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Use different techniques and materials to create art',
          'Follow directions during directed art projects',
          'Express creativity during free art projects',
        ]),
        ready(WORKING, ['Taking time to add detail', 'Precision when cutting and gluing']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Use materials in the way they were intended',
          'Use different techniques and materials to create art',
          'Follow directions during directed art projects',
          'Express creativity during free art projects',
          "Observe and appreciate classmates' works of art",
          'Explore music and movement with confidence',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        ['Taking time to add detail', 'Precision when cutting and gluing', 'Sharing ideas about artwork'],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to explore {their} creativity and improve on {their} precision when cutting and gluing.',
        'With continued practice, {name} will be able to create more detailed and complex pieces of art.',
      ]),
    ],
  },
  'Physical and Health Education': {
    phrase: 'physical and health education',
    sections: [
      paragraph('This term', [
        'This term, students worked on improving their overall mental, emotional and physical well-being.',
        'Through mindfulness, calming strategies (such as deep breathing and butterfly tapping), positive self-talk and learning to identify emotions, students practised what being in good health means.',
        'In P.E., students moved through units such as yoga and basketball.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Play safely (listen to instructions and cues, handle equipment appropriately, and be safe with body movements)',
          'Participate fairly and be a good sport',
          'Use calming strategies such as deep breathing',
        ]),
        ready(WORKING, ['Using calming strategies independently', 'Following game rules and taking turns']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Play safely (listen to instructions and cues, handle equipment appropriately, and be safe with body movements)',
          'Participate fairly and be a good sport',
          'Share observations about how the body changes and reacts while being active compared to resting',
          'Improve reflexes and ball-handling skills',
          'Engage in positive self-talk and positive affirmations',
          'Use calming strategies such as deep breathing',
          'Show strong resilience, stay focused and put in steady effort even when tasks feel challenging',
        ],
      ),
      list(
        'Working on',
        [WORKING],
        [
          'Using calming strategies independently',
          'Following game rules and taking turns',
          'Building resilience when tasks feel hard',
        ],
      ),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to explore various ways to support {their} mental, emotional and physical well-being.',
        '{name} will continue to work on independently making choices that contribute to {their} overall well-being.',
      ]),
    ],
  },
  'Career Education': {
    phrase: 'career education',
    sections: [
      paragraph('This term', [
        'This term, students talked about their strengths, set goals and learned about jobs in our community.',
      ]),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Name personal strengths and interests',
          'Set a simple learning goal',
          'Take care of classroom jobs responsibly',
        ]),
        ready(WORKING, ['Checking progress toward goals', 'Keeping materials organized']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Name personal strengths and interests',
          'Set a simple learning goal',
          'Work respectfully with others toward a shared goal',
          'Describe jobs people do at school and in the community',
          'Take care of classroom jobs responsibly',
        ],
      ),
      list('Working on', [WORKING], ['Checking progress toward goals', 'Keeping materials organized']),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to set goals and reflect on {their} growth.',
        'Talking at home about what {name} is good at will support confidence and goal setting.',
      ]),
    ],
  },
  ADST: {
    phrase: 'applied design, skills and technologies',
    sections: [
      paragraph('This term', ['This term, students designed, built and tested projects using a variety of materials.']),
      paragraph('Ready-made lists', [
        ready(ABLE, [
          'Come up with creative ideas',
          'Use tools and materials safely',
          'Test a design and make changes to improve it',
        ]),
        ready(WORKING, ["Trying again when a design doesn't work", 'Building on the ideas of others']),
      ]),
      list(
        'Is able to',
        [ABLE],
        [
          'Come up with creative ideas',
          'Choose materials and tools to make a design',
          'Use tools and materials safely',
          'Test a design and make changes to improve it',
          'Share a finished design and explain the thinking behind it',
        ],
      ),
      list('Working on', [WORKING], ["Trying again when a design doesn't work", 'Building on the ideas of others']),
      paragraph('Moving forward', [
        'Moving forward, {name} will continue to test and improve {their} designs.',
        "Building with blocks, boxes or recycled materials at home will support {name}'s design thinking.",
      ]),
    ],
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
  return starter.sections.map((s) => ({
    id: newId(),
    subjectId,
    title: s.title,
    kind: s.kind,
    intro: s.intro,
    items: s.lines.map((text) => ({ id: newId(), text })),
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
    version: 7,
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
