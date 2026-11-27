import type { AppData, CommentList, Link, Subject } from './types';

const newId = () => crypto.randomUUID();

const CURRICULUM = 'https://curriculum.gov.bc.ca';
const GRADES = [2, 3];

interface StarterSubject {
  /** How the subject reads in a sentence, used for the Proficiency list. Omit for no Proficiency list. */
  phrase?: string;
  /** Subject slug on curriculum.gov.bc.ca, e.g. "mathematics". */
  slug?: string;
  /** Extra links, for subjects without a slug. */
  links?: Link[];
  /** List title -> lines. Titles follow the BC curriculum's Curricular Competencies (or Core Competencies for General). */
  lists: Record<string, string[]>;
}

// Starter lines for a Grade 2/3 French Immersion class. Comments are written in English.
// Source: curriculum.gov.bc.ca, Grade 2 and 3 Curricular Competencies and Core Competencies.
const STARTER: Record<string, StarterSubject> = {
  'Main Comment': {
    // The overall report card comment. Not graded, so no Proficiency list.
    lists: {
      Opening: [
        '{name} has had a positive and productive term in our Grade 2/3 French Immersion class.',
        '{name} continues to grow as a learner and as a member of our classroom community.',
        '{name} has settled into the routines of our class with confidence.',
      ],
      'Overall progress': [
        '{name} is making steady progress in all areas of learning.',
        '{name} is meeting grade-level expectations in most areas.',
        '{name} is becoming a more confident French speaker and reader.',
        '{name} is working hard and making good progress with support in some areas.',
      ],
      Highlights: [
        '{name} brings enthusiasm and curiosity to our classroom every day.',
        '{name} is a kind friend who helps and includes others.',
        '{name} takes pride in learning and works hard to do a great job.',
      ],
      Goals: [
        'A goal for {name} this term is to read French books at home each week.',
        'A goal for {name} this term is to share ideas more often during class discussions.',
        'A goal for {name} this term is to stay focused during independent work time.',
      ],
      'Home support': [
        "Reading together at home, in French or English, will continue to support {name}'s learning.",
        'Thank you for your continued support at home.',
      ],
      Closing: [
        'It has been a pleasure teaching {name} this term.',
        "I look forward to seeing {name}'s continued growth.",
      ],
    },
  },
  Français: {
    phrase: 'French',
    slug: 'fral',
    lists: {
      'Exploring and reflecting': [
        '{name} listens carefully and understands most classroom instructions in French.',
        '{name} uses pictures and context clues to understand new French words.',
        '{name} notices similarities and differences between French and English.',
        '{name} reads simple French texts with growing fluency.',
      ],
      'Creating and communicating': [
        '{name} is gaining confidence speaking French in class and in small groups.',
        '{name} asks and answers simple questions in French.',
        '{name} writes simple sentences in French using familiar words.',
        '{name} is building a strong bank of French vocabulary.',
      ],
      'Next steps': [
        'Next, {name} will work on using French with classmates during play and group work.',
        '{name} is encouraged to read French books at home for a few minutes each day.',
        'Next, {name} will practise adding details to written sentences in French.',
        'Next, {name} will work on speaking in full French sentences instead of switching to English.',
      ],
    },
  },
  'English Language Arts': {
    phrase: 'English Language Arts',
    slug: 'english-language-arts',
    lists: {
      'Comprehend and connect': [
        '{name} reads grade-level texts with fluency and expression.',
        '{name} uses strategies such as predicting and visualizing to understand stories.',
        '{name} makes thoughtful connections between stories and personal experiences.',
        '{name} can retell the main events of a story in order.',
      ],
      'Create and communicate': [
        '{name} writes stories with a clear beginning, middle and end.',
        '{name} shares ideas clearly and asks questions during class discussions.',
        '{name} uses capital letters, periods and common spelling patterns in writing.',
      ],
      'Next steps': [
        'Next, {name} will work on using capital letters and punctuation consistently.',
        '{name} is encouraged to read aloud at home to build fluency.',
        'Next, {name} will add more detail and description to written work.',
        'Next, {name} will practise making predictions and checking them while reading.',
      ],
    },
  },
  Math: {
    phrase: 'math',
    slug: 'mathematics',
    lists: {
      'Reasoning and analyzing': [
        '{name} uses mental math strategies to add and subtract with growing confidence.',
        '{name} makes reasonable estimates by comparing to familiar amounts.',
        '{name} uses materials and drawings to model math ideas.',
      ],
      'Understanding and solving': [
        '{name} solves problems using more than one strategy.',
        '{name} connects math problems to everyday life.',
        '{name} perseveres when a problem is challenging.',
      ],
      'Communicating and representing': [
        '{name} explains mathematical thinking using pictures, numbers and words.',
        '{name} shows work clearly so others can follow the thinking.',
      ],
      'Connecting and reflecting': [
        '{name} shares strategies with classmates and considers other ways to solve problems.',
        '{name} recognizes and extends patterns and connects math to other subjects.',
      ],
      'Next steps': [
        'Next, {name} will practise addition and subtraction facts to build fluency.',
        'Next, {name} will work on explaining how an answer was found.',
        'Next, {name} will practise skip counting by 2s, 5s and 10s.',
        '{name} is encouraged to check work carefully before handing it in.',
      ],
    },
  },
  Science: {
    phrase: 'science',
    slug: 'science',
    lists: {
      'Questioning and predicting': [
        '{name} is curious about the natural world and asks thoughtful questions.',
        '{name} makes predictions based on what is already known.',
      ],
      'Planning and conducting': [
        '{name} makes careful observations during hands-on investigations.',
        '{name} uses tools safely to observe and measure.',
      ],
      'Processing and analyzing data and information': [
        '{name} sorts and records observations using drawings and simple tables.',
        '{name} compares results with predictions.',
      ],
      Evaluating: ['{name} uses evidence from investigations to explain ideas.'],
      'Applying and innovating': [
        '{name} works well with others to design and build projects.',
        '{name} shows care for living things and the local environment.',
      ],
      Communicating: ['{name} shares findings clearly using pictures, words and models.'],
      'Next steps': [
        'Next, {name} will work on recording observations with pictures and words.',
        '{name} is encouraged to explain the reasons behind predictions.',
        'Next, {name} will practise comparing results with predictions.',
      ],
    },
  },
  'Social Studies': {
    phrase: 'social studies',
    slug: 'social-studies',
    lists: {
      'Inquiry skills': [
        '{name} asks thoughtful questions and gathers information from more than one source.',
        '{name} reads and creates simple maps using symbols and directions.',
      ],
      Significance: ['{name} explains why people, places and events are important to different groups.'],
      Evidence: ['{name} makes thoughtful inferences about objects, images and stories.'],
      'Continuity and change': ['{name} puts events in order and describes what has changed and what has stayed the same.'],
      'Cause and consequence': ['{name} recognizes how decisions and events can affect people and communities.'],
      Perspective: [
        '{name} understands that people can have different points of view and listens with respect.',
        '{name} shows respect and curiosity when learning about local First Peoples.',
      ],
      'Ethical judgment': ['{name} shares thoughtful opinions about what is fair and what we can learn from the past.'],
      'Next steps': [
        'Next, {name} will work on sharing ideas during class discussions.',
        'Next, {name} will practise gathering information from different sources.',
        '{name} is encouraged to explain the reasons behind opinions.',
      ],
    },
  },
  'Arts Education': {
    phrase: 'arts education',
    slug: 'arts-education',
    lists: {
      'Exploring and creating': [
        '{name} explores a variety of materials and techniques with confidence.',
        '{name} uses imagination to create original work, alone and with others.',
      ],
      'Reasoning and reflecting': [
        '{name} reflects on the choices made when creating artwork.',
        '{name} refines ideas and skills through practice.',
      ],
      'Communicating and documenting': [
        '{name} expresses feelings and ideas through art, music, drama and dance.',
        '{name} gives kind and helpful feedback about the work of others.',
      ],
      'Next steps': [
        'Next, {name} will work on taking time to add detail to artwork.',
        '{name} is encouraged to share ideas about artwork with classmates.',
        'Next, {name} will practise trying new materials and techniques.',
      ],
    },
  },
  'Physical and Health Education': {
    phrase: 'physical and health education',
    slug: 'physical-health-education',
    lists: {
      'Physical literacy': [
        '{name} is developing strong movement skills such as throwing, catching and balancing.',
        '{name} shows good sportsmanship, fair play and safety.',
      ],
      'Healthy and active living': [
        '{name} participates actively and with enthusiasm in daily physical activity.',
        '{name} can name healthy choices for eating and staying active.',
      ],
      'Social and community health': ['{name} cooperates well with teammates and treats others with respect.'],
      'Mental well-being': ['{name} uses strategies such as deep breathing to manage big feelings.'],
      'Next steps': [
        'Next, {name} will work on following game rules and taking turns.',
        '{name} is encouraged to try new activities with a positive attitude.',
        'Next, {name} will practise strategies for staying calm when frustrated.',
      ],
    },
  },
  'Career Education': {
    phrase: 'career education',
    slug: 'career-education',
    // The curriculum lists these competencies without group headings, so the sections are plain groupings.
    lists: {
      'Strengths and goals': [
        '{name} recognizes personal strengths, interests and accomplishments.',
        '{name} sets realistic learning goals and works toward them.',
        '{name} understands why learning matters now and in the future.',
      ],
      'Working with others': [
        '{name} builds positive relationships with classmates.',
        '{name} shares ideas, feelings and information respectfully.',
        '{name} works respectfully with others toward common goals.',
      ],
      'Roles and work habits': [
        '{name} shows effective work habits and keeps materials organized.',
        '{name} can describe the roles of people at school, at home and in the community.',
        '{name} is curious about the skills needed for different jobs in our community.',
      ],
      'Next steps': [
        'Next, {name} will work on setting a small learning goal and checking progress.',
        'Next, {name} will practise keeping materials and work organized.',
        '{name} is encouraged to talk at home about the jobs of family and community members.',
      ],
    },
  },
  ADST: {
    phrase: 'applied design, skills and technologies',
    slug: 'adst',
    lists: {
      'Applied Design': [
        '{name} generates creative ideas from personal experiences and interests.',
        '{name} builds on the ideas of others and chooses an idea to pursue.',
        '{name} chooses tools and materials thoughtfully to make a product.',
        '{name} uses trial and error to solve problems and improve designs.',
        '{name} proudly shares finished designs and explains the thinking behind them.',
      ],
      'Applied Skills': [
        '{name} uses materials, tools and technology safely.',
        '{name} develops new skills through play and working with others.',
      ],
      'Applied Technologies': ['{name} explores simple tools and technologies with curiosity.'],
      'Next steps': [
        'Next, {name} will work on testing a design and making changes to improve it.',
        'Next, {name} will practise explaining the design process to others.',
        '{name} is encouraged to try new tools and materials with care.',
      ],
    },
  },
  General: {
    links: [
      { label: 'Core Competencies', url: `${CURRICULUM}/competencies` },
      { label: 'Communication', url: `${CURRICULUM}/competencies/communication` },
      { label: 'Thinking', url: `${CURRICULUM}/competencies/thinking` },
      { label: 'Personal and Social', url: `${CURRICULUM}/competencies/personal-and-social` },
    ],
    lists: {
      Communication: [
        '{name} shares ideas clearly and listens respectfully to others.',
        '{name} works well with classmates and contributes to group tasks.',
      ],
      Thinking: [
        '{name} comes up with creative ideas and is willing to try new things.',
        '{name} thinks carefully about learning and can describe next steps.',
      ],
      'Personal and Social': [
        '{name} is a kind and caring member of our classroom community.',
        '{name} takes responsibility for choices and works independently.',
        '{name} includes others and helps keep our classroom safe and welcoming.',
        '{name} shares family traditions with pride and respects the differences of others.',
      ],
      'Next steps': [
        'Next, {name} will work on staying focused during independent work time.',
        '{name} is encouraged to ask for help when something is tricky.',
        'Next, {name} will practise solving problems with classmates calmly and kindly.',
      ],
      Closing: ['It has been a pleasure to see {name} grow this term.', 'Keep up the great work, {name}!'],
    },
  },
};

/** Provincial Proficiency Scale (K-9) wording from the BC K-12 Student Reporting Policy. */
function proficiencyLines(phrase: string): string[] {
  return [
    `{name} is Emerging in ${phrase}, showing an initial understanding of the concepts and skills we have explored.`,
    `{name} is Developing in ${phrase}, showing a partial understanding of the concepts and skills we have explored.`,
    `{name} is Proficient in ${phrase}, showing a complete understanding of the concepts and skills we have explored.`,
    `{name} is Extending in ${phrase}, showing a sophisticated understanding of the concepts and skills we have explored.`,
  ];
}

function linksFor(starter: StarterSubject): Link[] | undefined {
  return starter.slug
    ? GRADES.map((g) => ({ label: `Grade ${g}`, url: `${CURRICULUM}/curriculum/${starter.slug}/${g}/core` }))
    : starter.links;
}

/** Curriculum links for a starter subject, matched by name. Undefined for subjects the teacher added. */
export function starterLinks(subjectName: string): Link[] | undefined {
  const key = subjectName.trim().toLowerCase();
  const entry = Object.entries(STARTER).find(([name]) => name.toLowerCase() === key);
  return entry && linksFor(entry[1]);
}

function buildSubject(subjectName: string, starter: StarterSubject): { subject: Subject; lists: CommentList[] } {
  const subject: Subject = { id: newId(), name: subjectName, links: linksFor(starter) };
  const toList = (title: string, lines: string[]): CommentList => ({
    id: newId(),
    subjectId: subject.id,
    title,
    items: lines.map((text) => ({ id: newId(), text })),
  });
  const lists = Object.entries(starter.lists).map(([title, lines]) => toList(title, lines));
  if (starter.phrase) lists.unshift(toList('Proficiency', proficiencyLines(starter.phrase)));
  return { subject, lists };
}

/** A starter subject with its sections, by exact name. Used to add new starter subjects to saved data. */
export function createStarterSubject(subjectName: string): { subject: Subject; lists: CommentList[] } | undefined {
  const starter = STARTER[subjectName];
  return starter && buildSubject(subjectName, starter);
}

/** Starting tone notes for the AI. The teacher can edit them in Settings. */
export const DEFAULT_AI_STYLE = `- Use warm, accessible language.
- Write so a Grade 6 student could read and understand it: short sentences and everyday words.
- Keep the language and terminology polished and professional. Simple does not mean casual: no slang, no exclamation marks.
- Avoid education jargon (for example "demonstrates proficiency in", "leverages", "metacognitive"). Keep BC terms like Proficient and Communication.`;

export function createSeedData(): AppData {
  const built = Object.entries(STARTER).map(([name, starter]) => buildSubject(name, starter));
  return {
    version: 4,
    subjects: built.map((b) => b.subject),
    lists: built.flatMap((b) => b.lists),
    students: [],
    comments: {},
    settings: { charLimit: 1000, aiStyle: DEFAULT_AI_STYLE },
  };
}
