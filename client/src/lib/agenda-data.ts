export interface AgendaResource {
  label: string;
  url: string;
}

export interface AgendaItem {
  id: string;
  title: string;
  duration: number;
  objective: string;
  description: string;
  facilitator: string;
  resources: AgendaResource[];
}

export interface DayData {
  title: string;
  startTime: string;
  items: AgendaItem[];
}

export interface AgendaData {
  [key: string]: DayData;
}

export const agendaData: AgendaData = {
  'day-1': {
    title: 'Day 1: Jan 19',
    startTime: '16:30',
    items: [
      {
        id: 'd1-item-1',
        title: 'Individual Arrivals & Check-in',
        duration: 210,
        objective: 'To ensure a smooth and welcoming arrival for all participants, allowing them time to settle in and transition into the summit\'s atmosphere.',
        description: 'Individual participants will arrive at Catania Airport (CTA) and receive private transfers to the hotel. This period is for checking in, settling into the room, and taking a moment to decompress before the evening activities begin.',
        facilitator: 'Hotel Staff',
        resources: []
      },
      {
        id: 'd1-item-2',
        title: 'Sicilian Welcome Dinner at the Hotel',
        duration: 180,
        objective: 'To officially kick off the summit and begin fostering connections between colleagues from different offices in a relaxed, authentic Sicilian setting.',
        description: 'To accommodate tired travelers, a Sicilian Dinner will be held at the UnaHotel, complete with Sicilian music to create an authentic atmosphere. Seating will be strategically arranged to mix people from each office, with the goal of helping colleagues bond and get to know each other better.',
        facilitator: 'Tangoo Team',
        resources: []
      }
    ]
  },
  'day-2': {
    title: 'Day 2: Jan 20',
    startTime: '08:00',
    items: [
      {
        id: 'd2-item-1',
        title: 'Mindfulness practice or wellness session',
        duration: 60,
        objective: 'To offer a moment for mindfulness and physical well-being, allowing participants to center themselves before a day of strategic workshops.',
        description: 'An optional wellness session to start the day, helping to center minds and bodies in preparation for the upcoming sessions.',
        facilitator: 'Wellness Coach',
        resources: []
      },
      {
        id: 'd2-item-2',
        title: 'Free Time',
        duration: 60,
        objective: 'A break in the schedule.',
        description: 'A break in the schedule.',
        facilitator: '',
        resources: []
      },
      {
        id: 'd2-item-3',
        title: 'Opening Remarks & P2 Celebration',
        duration: 30,
        objective: 'To energize the team by celebrating past successes and setting a clear, exciting stage for the company\'s next chapter.',
        description: 'Luke and Marino will officially kick off the sessions by celebrating the immense sense of accomplishment from the P2 roadmap closing. This moment of celebration will be coupled with key company announcements.',
        facilitator: 'Luke and Marino',
        resources: []
      },
      {
        id: 'd2-item-4',
        title: 'Climate Survey Launch',
        duration: 45,
        objective: 'To officially launch the climate survey, explain its importance and benefits, outline the next steps, and answer questions.',
        description: 'A dedicated session to kick off the climate survey project. The team will learn about the goals of the survey, the positive impact of their feedback, and what to expect after the results are collected. Includes a Q&A to ensure clarity and buy-in.',
        facilitator: 'Human Capital',
        resources: []
      },
      {
        id: 'd2-item-5',
        title: 'Coffee Break',
        duration: 15,
        objective: 'A short break for coffee and refreshments.',
        description: 'A short break for coffee and refreshments.',
        facilitator: '',
        resources: []
      },
      {
        id: 'd2-item-6',
        title: 'Programmatic & Bid Manager Workshop',
        duration: 90,
        objective: 'To sharpen collective programmatic expertise and align on best practices for bid management.',
        description: 'A focused workshop for team members to dive deep into programmatic strategies and bid management techniques, ensuring alignment and sharing of advanced knowledge.',
        facilitator: 'Francesco De Grazia and Matteo',
        resources: [
          {
            label: 'Workshop Document',
            url: 'https://docs.google.com/document/d/1uocFiUmcJHseVQRKF6veOw618Dx8t-4Y1rHy3wDG4fE/edit?usp=sharing'
          }
        ]
      }
    ]
  },
  'day-3': {
    title: 'Day 3: Jan 21',
    startTime: '09:30',
    items: [
      {
        id: 'd3-item-1',
        title: 'Mindfulness or Wellness Session',
        duration: 30,
        objective: 'To provide a centering and rejuvenating start to the day.',
        description: 'An optional morning session to promote wellness and focus ahead of the day\'s workshops.',
        facilitator: 'Wellness Coach',
        resources: []
      },
      {
        id: 'd3-item-2',
        title: 'Company Announcement: SOP for Wide Employees Pool',
        duration: 45,
        objective: 'To announce and explain the new SOP for a company-wide employee pool.',
        description: 'A session dedicated to announcing the new SOP, detailing its benefits, how it will work.',
        facilitator: 'Management',
        resources: []
      },
      {
        id: 'd3-item-3',
        title: 'Coffee Break',
        duration: 15,
        objective: 'A short break for coffee and refreshments.',
        description: 'A short break for coffee and refreshments.',
        facilitator: '',
        resources: []
      },
      {
        id: 'd3-item-4',
        title: 'P3 Roadmap Opening Presentations',
        duration: 120,
        objective: 'To officially launch and align on the forward-looking P3 roadmap.',
        description: 'Teams present their forward-looking P3 Roadmaps, creating clarity, alignment, and excitement for the journey ahead.',
        facilitator: 'Strategic Teams',
        resources: []
      }
    ]
  }
};
