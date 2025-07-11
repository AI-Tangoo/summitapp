import { storage } from "../server/storage";
import type { InsertAgendaItem } from "@shared/schema";

const agendaData: InsertAgendaItem[] = [
  // Day 1: Tuesday, September 9th – Arrival & Welcome
  {
    itemId: "d1-item-1",
    title: "Individual Arrivals & Check-in",
    duration: 210, // 16:30 - 20:00 (3.5 hours)
    objective: "To ensure a smooth and welcoming arrival for all participants, allowing them time to settle in and transition into the summit's atmosphere.",
    description: "Individual participants will arrive at Catania Airport (CTA) and receive private transfers to the hotel. This period is for checking in, settling into the room, and taking a moment to decompress before the evening activities begin.",
    facilitator: "Hotel Staff",
    dayId: "day-1",
    position: 1,
    resources: []
  },
  {
    itemId: "d1-item-2",
    title: "Sicilian Welcome Dinner at the Hotel",
    duration: 240, // 20:00 - Late (4 hours estimated)
    objective: "To officially kick off the summit and begin fostering connections between colleagues from different offices in a relaxed, authentic Sicilian setting.",
    description: "To accommodate tired travelers, a Sicilian Dinner will be held at the UnaHotel, complete with Sicilian music to create an authentic atmosphere. Seating will be strategically arranged to mix people from each office, with the goal of helping colleagues bond and get to know each other better.",
    facilitator: "Tangoo Team",
    dayId: "day-1",
    position: 2,
    resources: []
  },

  // Day 2: Wednesday, September 10th – Solidifying Our Core
  {
    itemId: "d2-item-1",
    title: "Mindfulness practice or wellness session",
    duration: 60, // 08:00 - 09:00
    objective: "To offer a moment for mindfulness and physical well-being, allowing participants to center themselves before a day of strategic workshops.",
    description: "An optional wellness session to start the day, helping to center minds and bodies in preparation for the upcoming sessions.",
    facilitator: "Wellness Coach",
    dayId: "day-2",
    position: 1,
    resources: []
  },
  {
    itemId: "d2-item-2",
    title: "Free Time",
    duration: 60, // 09:00 - 10:00
    objective: "A break in the schedule.",
    description: "Free time for participants to prepare for the day ahead.",
    facilitator: "",
    dayId: "day-2",
    position: 2,
    resources: []
  },
  {
    itemId: "d2-item-3",
    title: "Opening Remarks & P2 Celebration",
    duration: 30, // 10:00 - 10:30
    objective: "To energize the team by celebrating past successes and setting a clear, exciting stage for the company's next chapter.",
    description: "Luke and Marino will officially kick off the sessions by celebrating the immense sense of accomplishment from the P2 roadmap closing. This moment of celebration will be coupled with key company announcements.",
    facilitator: "Luke and Marino",
    dayId: "day-2",
    position: 3,
    resources: []
  },
  {
    itemId: "d2-item-4",
    title: "Climate Survey Launch",
    duration: 45, // 10:30 - 11:15
    objective: "To officially launch the climate survey, explain its importance and benefits, outline the next steps, and answer questions.",
    description: "A dedicated session to kick off the climate survey project. The team will learn about the goals of the survey, the positive impact of their feedback, and what to expect after the results are collected. Includes a Q&A to ensure clarity and buy-in.",
    facilitator: "Human Capital",
    dayId: "day-2",
    position: 4,
    resources: []
  },
  {
    itemId: "d2-item-5",
    title: "Coffee Break",
    duration: 15, // 11:15 - 11:30
    objective: "A short break for coffee and refreshments.",
    description: "A short break for coffee and refreshments.",
    facilitator: "",
    dayId: "day-2",
    position: 5,
    resources: []
  },
  {
    itemId: "d2-item-6",
    title: "Programmatic & Bid Manager Workshop",
    duration: 90, // 11:30 - 13:00
    objective: "To sharpen collective programmatic expertise and align on best practices for bid management.",
    description: "A focused workshop for team members to dive deep into programmatic strategies and bid management techniques, ensuring alignment and sharing of advanced knowledge.",
    facilitator: "Francesco De Grazia and Matteo",
    dayId: "day-2",
    position: 6,
    resources: [
      {
        label: "Workshop Document",
        url: "https://docs.google.com/document/d/1uocFiUmcJHseVQRKF6veOw618Dx8t-4Y1rHy3wDG4fE/edit?usp=sharing"
      }
    ]
  },
  {
    itemId: "d2-item-7",
    title: "Lunch",
    duration: 90, // 13:00 - 14:30
    objective: "Break for lunch.",
    description: "Lunch will be served at the hotel.",
    facilitator: "",
    dayId: "day-2",
    position: 7,
    resources: []
  },
  {
    itemId: "d2-item-8",
    title: "Free Time",
    duration: 30, // 14:30 - 15:00
    objective: "A break in the schedule.",
    description: "Free time for participants to rest and prepare for the afternoon session.",
    facilitator: "",
    dayId: "day-2",
    position: 8,
    resources: []
  },
  {
    itemId: "d2-item-9",
    title: "Vulnerability Workshop",
    duration: 120, // 15:00 - 17:00
    objective: "To build deeper psychological safety and trust within the team.",
    description: "Inspired by the 5H session from the last summit or frameworks like \"5 Dysfunctions of a Team,\" this powerful workshop focuses on vulnerability and constructive feedback to build psychological safety.",
    facilitator: "Facilitator TBD",
    dayId: "day-2",
    position: 9,
    resources: []
  },
  {
    itemId: "d2-item-10",
    title: "Free Time",
    duration: 180, // 17:00 - 20:00
    objective: "Time to rest and recharge.",
    description: "Time to rest, recharge, and get ready for the evening.",
    facilitator: "",
    dayId: "day-2",
    position: 10,
    resources: []
  },
  {
    itemId: "d2-item-11",
    title: "Dinner & Wine Tasting",
    duration: 240, // 20:00 - Late
    objective: "To enjoy a beautiful evening with a group dinner and integrated wine tasting experience.",
    description: "The team will travel to a group dinner that includes a curated wine tasting experience, providing a change of scenery and another opportunity for connection.",
    facilitator: "Event Coordinator",
    dayId: "day-2",
    position: 11,
    resources: []
  },

  // Day 3: Thursday, September 11th – Sharpening Our Edge
  {
    itemId: "d3-item-1",
    title: "Mindfulness or Wellness Session",
    duration: 30, // 09:30 - 10:00
    objective: "To provide a centering and rejuvenating start to the day.",
    description: "An optional morning session to promote wellness and focus ahead of the day's workshops.",
    facilitator: "Wellness Coach",
    dayId: "day-3",
    position: 1,
    resources: []
  },
  {
    itemId: "d3-item-2",
    title: "Company Announcement: SOP for Wide Employees Pool",
    duration: 45, // 10:00 - 10:45
    objective: "To announce and explain the new SOP for a company-wide employee pool.",
    description: "A session dedicated to announcing the new SOP, detailing its benefits, how it will work.",
    facilitator: "Management Team",
    dayId: "day-3",
    position: 2,
    resources: []
  },
  {
    itemId: "d3-item-3",
    title: "Coffee Break",
    duration: 15, // 10:45 - 11:00
    objective: "A short break for coffee and refreshments.",
    description: "A short break for coffee and refreshments.",
    facilitator: "",
    dayId: "day-3",
    position: 3,
    resources: []
  },
  {
    itemId: "d3-item-4",
    title: "P3 Roadmap Opening Presentations",
    duration: 120, // 11:00 - 13:00
    objective: "To officially launch and align on the forward-looking P3 roadmap.",
    description: "Teams present their forward-looking P3 Roadmaps, creating clarity, alignment, and excitement for the journey ahead.",
    facilitator: "Strategic Teams",
    dayId: "day-3",
    position: 4,
    resources: []
  },
  {
    itemId: "d3-item-5",
    title: "Lunch",
    duration: 90, // 13:00 - 14:30
    objective: "Break for lunch.",
    description: "Lunch will be served at the hotel.",
    facilitator: "",
    dayId: "day-3",
    position: 5,
    resources: []
  },
  {
    itemId: "d3-item-6",
    title: "Free Time",
    duration: 30, // 14:30 - 15:00
    objective: "A break in the schedule.",
    description: "Free time for participants to rest and prepare for the afternoon session.",
    facilitator: "",
    dayId: "day-3",
    position: 6,
    resources: []
  },
  {
    itemId: "d3-item-7",
    title: "RAGB Workshop: Shaping Our 2026 Picture of Success",
    duration: 120, // 15:00 - 17:00
    objective: "To collaboratively gather key data and insights that will shape the company's picture of success for 2026.",
    description: "An integrated RAGB (Stop, Start, Continue, Ideas) workshop designed to harness the collective intelligence of the team. This session will focus on gathering the essential data needed to define and shape our strategic goals and picture of success for 2026.",
    facilitator: "Luke, supported by others",
    dayId: "day-3",
    position: 7,
    resources: []
  },
  {
    itemId: "d3-item-8",
    title: "Free Time & Welcoming Clients",
    duration: 120, // 17:00 - 19:00
    objective: "To provide a period of rest for the team while beginning to welcome arriving clients.",
    description: "A period of free time for the team to recharge. During this time, we will also begin to welcome our clients as they arrive at the hotel.",
    facilitator: "",
    dayId: "day-3",
    position: 8,
    resources: []
  },
  {
    itemId: "d3-item-9",
    title: "Beach Walkthrough & Aperitivo Dinner",
    duration: 240, // 20:00 - Late
    objective: "To integrate clients with the team in a relaxed, informal, and scenic setting.",
    description: "The evening begins with a walkthrough to the beach, followed by an aperitivo dinner. The dinner arrangement is flexible, allowing some team members to dine freely while others will join clients to foster connections.",
    facilitator: "Event Coordinator",
    dayId: "day-3",
    position: 9,
    resources: []
  },

  // Day 4: Friday, September 12th – The Union
  {
    itemId: "d4-item-1",
    title: "Team Building with Clients & Lunch",
    duration: 360, // 09:00 - 15:00 (6 hours)
    objective: "To build strong bonds between the team and clients through a fun, collaborative, and active experience that includes lunch.",
    description: "A hands-on team-building activity with clients, designed to break down barriers and foster collaboration in a dynamic setting. Options include Mount Etna Treasure Hunt & Lunch or Alcantara Gorges Rafting & Lunch.",
    facilitator: "Activity Coordinator",
    dayId: "day-4",
    position: 1,
    resources: []
  },
  {
    itemId: "d4-item-2",
    title: "Keynote: The Art of Storytelling",
    duration: 60, // 15:00 - 16:00
    objective: "To inspire the unified group with a lesson on building a shared narrative of success.",
    description: "An inspiring keynote presentation on the art of storytelling, framed not as a sales tactic, but as a powerful method for building a shared vision and connection.",
    facilitator: "Keynote Speaker",
    dayId: "day-4",
    position: 2,
    resources: []
  },
  {
    itemId: "d4-item-3",
    title: "Coffee Break",
    duration: 15, // 16:00 - 16:15
    objective: "A short break for coffee and refreshments.",
    description: "A short break for coffee and refreshments.",
    facilitator: "",
    dayId: "day-4",
    position: 3,
    resources: []
  },
  {
    itemId: "d4-item-4",
    title: "Build Your AI Tool: Co-Creation Workshop",
    duration: 105, // 16:15 - 18:00
    objective: "To dissolve the client-vendor boundary by co-creating tangible solutions to real challenges in real-time.",
    description: "A high-impact, interactive workshop. Each client will sit at a table with Tangooers to analyze their biggest challenges. The mixed teams will then have 45 minutes to build a prototype AI tool using Replit to address the client's pain point.",
    facilitator: "Technical Teams",
    dayId: "day-4",
    position: 4,
    resources: []
  },
  {
    itemId: "d4-item-5",
    title: "Free Time",
    duration: 120, // 18:00 - 20:00
    objective: "Time to rest and recharge.",
    description: "Time to rest, recharge, and get ready for the evening.",
    facilitator: "",
    dayId: "day-4",
    position: 5,
    resources: []
  },
  {
    itemId: "d4-item-6",
    title: "Cooking Class, Dinner & After-Party in Taormina",
    duration: 300, // 20:00 - Late (5 hours)
    objective: "To celebrate the summit's success with a fun, hands-on, and memorable culinary experience, strengthening bonds with clients in a relaxed and interactive setting.",
    description: "For the grand finale, we will travel to the beautiful town of Taormina for a special evening. We'll join our clients in a hands-on cooking class to learn how to make traditional Sicilian dishes, including arancini. Afterwards, we will all enjoy the delicious meal we've prepared together.",
    facilitator: "Culinary Instructor",
    dayId: "day-4",
    position: 6,
    resources: []
  },

  // Day 5: Saturday, September 13th – A Light Close
  {
    itemId: "d5-item-1",
    title: "Breakfast & Farewells",
    duration: 150, // 09:30 - 12:00 (2.5 hours)
    objective: "To provide a relaxed, informal closing to the event, allowing for final goodbyes and reflection.",
    description: "A final shared breakfast with no formal sessions. This time is reserved for quiet reflection and informal goodbyes, ensuring everyone leaves feeling reconnected, reset, and ready to carry the energy of the summit into the future. Departures are scheduled between 12:00 and 15:00.",
    facilitator: "",
    dayId: "day-5",
    position: 1,
    resources: []
  }
];

async function seedDatabase() {
  try {
    console.log("Starting database seeding...");
    
    // Clear existing agenda items
    console.log("Clearing existing agenda items...");
    const existingItems = await storage.getAgendaItems();
    for (const item of existingItems) {
      await storage.deleteAgendaItem(item.id);
    }
    
    // Insert new agenda items
    console.log("Inserting new agenda items...");
    let seededCount = 0;
    
    for (const item of agendaData) {
      try {
        await storage.createAgendaItem(item);
        seededCount++;
        console.log(`✓ Seeded: ${item.title}`);
      } catch (error) {
        console.error(`✗ Failed to seed: ${item.title}`, error);
      }
    }
    
    console.log(`\n🎉 Database seeding completed! Seeded ${seededCount} items.`);
    
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

// Run the seeding when this file is executed
seedDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  });

export { seedDatabase };