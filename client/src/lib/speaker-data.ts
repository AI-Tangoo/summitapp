export interface Speaker {
  name: string;
  role: string;
  status: string;
  country: string;
  image: string;
  linkedin?: string;
  video?: string;
  domain: string;
  signatureConcepts: string;
  style: string;
  tone: string;
  eventTypes: string;
  languages: string;
}

export interface SpeakerData {
  [key: string]: Speaker;
}

export const speakerData: SpeakerData = {
  'tez': {
    name: 'Amy Tez',
    role: 'CEO Whisperer & Communications Strategist',
    status: 'In Review',
    country: 'United Kingdom',
    image: 'https://images.unsplash.com/photo-1494790108755-2616b9c23485?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&h=300',
    linkedin: 'https://www.linkedin.com/in/supatez/',
    video: 'https://youtu.be/dKDV0ZS7OlE',
    domain: 'Leadership Communication, Executive Presence, Storytelling',
    signatureConcepts: 'Empowering leaders to "Speak Like a Leader"—own the pause, tell compelling stories.',
    style: 'Direct, confident, practical—focused on actionable techniques.',
    tone: 'Professional but approachable',
    eventTypes: 'Corporate retreats, leadership development programs',
    languages: 'English'
  },
  'lancaster': {
    name: 'Simon Lancaster',
    role: 'Speechwriter & Author',
    status: 'Not Available',
    country: 'United Kingdom',
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&h=300',
    linkedin: 'https://www.linkedin.com/in/simon-lancaster-speechwriter/',
    video: 'https://youtu.be/bGBamfWasNQ',
    domain: 'Rhetoric, Speechwriting, Executive Communication',
    signatureConcepts: '"The Language of Leadership" – emphasizing rhetorical techniques.',
    style: 'Eloquent, theatrical, intellectually engaging.',
    tone: 'Sophisticated and inspiring',
    eventTypes: 'High-level conferences, executive briefings',
    languages: 'English'
  },
  'warren': {
    name: 'Lee Warren',
    role: 'Persuasion Expert & Magician',
    status: 'In Review',
    country: 'United Kingdom',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&h=300',
    linkedin: 'https://www.linkedin.com/in/leewarrenspeaker/',
    video: 'https://youtu.be/o4B426CAlEo',
    domain: 'Sales Persuasion, Business Communication, Networking',
    signatureConcepts: 'Integrates magic, psychology, and theatre to enhance persuasion.',
    style: 'Entertaining, memorable, highly interactive.',
    tone: 'Energetic and engaging',
    eventTypes: 'Sales conferences, team building events',
    languages: 'English'
  }
};
