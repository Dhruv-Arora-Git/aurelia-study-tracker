import { QuoteItem } from '../types/models';

export const STUDY_QUOTES: QuoteItem[] = [
  {
    text: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
  },
  {
    text: 'It is not that we have a short time to live, but that we waste a lot of it.',
    author: 'Seneca',
  },
  {
    text: 'Clarity about what matters provides clarity about what does not.',
    author: 'Cal Newport',
  },
  {
    text: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    author: 'James Clear',
  },
  {
    text: 'Amateurs sit and wait for inspiration, the rest of us just get up and go to work.',
    author: 'Stephen King',
  },
  {
    text: 'Concentrate all your thoughts upon the work at hand. The sun’s rays do not burn until brought to a focus.',
    author: 'Alexander Graham Bell',
  },
  {
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
  },
  {
    text: 'The secret of getting ahead is getting started. The secret of getting started is breaking complex tasks into small manageable ones.',
    author: 'Mark Twain',
  },
  {
    text: 'No great thing is created suddenly, any more than a bunch of grapes or a fig.',
    author: 'Epictetus',
  },
  {
    text: 'First say to yourself what you would be; and then do what you have to do.',
    author: 'Epictetus',
  },
  {
    text: 'Small daily improvements over time lead to stunning results.',
    author: 'Robin Sharma',
  },
  {
    text: 'Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.',
    author: 'Richard Feynman',
  },
  {
    text: 'Patience and perseverance have a magical effect before which difficulties disappear and obstacles vanish.',
    author: 'John Quincy Adams',
  },
  {
    text: 'Waste no more time arguing about what a good person should be. Be one.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'The ability to perform deep work is becoming increasingly rare at exactly the same time it is becoming increasingly valuable.',
    author: 'Cal Newport',
  },
  {
    text: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
  },
  {
    text: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
  },
  {
    text: 'Time is the scarcest resource and unless it is managed nothing else can be managed.',
    author: 'Peter Drucker',
  },
  {
    text: 'Don’t watch the clock; do what it does. Keep going.',
    author: 'Sam Levenson',
  },
  {
    text: 'What you do every day matters more than what you do once in a while.',
    author: 'Gretchen Rubin',
  },
  {
    text: 'Slow is smooth, and smooth is fast.',
    author: 'Archilochus',
  },
  {
    text: 'Knowledge is proud that it knows so much; wisdom is humble that it knows no more.',
    author: 'William Cowper',
  },
  {
    text: 'The chief beauty about time is that you cannot waste it in advance.',
    author: 'Arnold Bennett',
  },
  {
    text: 'Attention is the rarest and purest form of generosity.',
    author: 'Simone Weil',
  },
  {
    text: 'Genius is eternal patience.',
    author: 'Michelangelo',
  },
  {
    text: 'Make each day your masterpiece.',
    author: 'John Wooden',
  },
  {
    text: 'Start where you are. Use what you have. Do what you can.',
    author: 'Arthur Ashe',
  },
  {
    text: 'Quiet the mind, and the soul will speak.',
    author: 'Ma Jaya Sati Bhagavati',
  },
  {
    text: 'Rest is not idleness, and to lie sometimes on the grass under trees is by no means a waste of time.',
    author: 'John Lubbock',
  },
  {
    text: 'Consistency is the true foundation of mastery.',
    author: 'Aurelia Curated',
  },
];

export function getQuoteForStudyDate(studyDate: string): QuoteItem {
  let hash = 0;
  for (let i = 0; i < studyDate.length; i++) {
    hash = (hash * 31 + studyDate.charCodeAt(i)) >>> 0;
  }
  return STUDY_QUOTES[hash % STUDY_QUOTES.length];
}
