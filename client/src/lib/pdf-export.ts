import type { AgendaItem } from '@shared/schema';

export const downloadPDF = async (agendaItems?: AgendaItem[]) => {
  try {
    if (!agendaItems || agendaItems.length === 0) {
      alert('No agenda items available for export.');
      return;
    }

    console.log('Starting PDF generation with', agendaItems.length, 'items');
    console.log('PDF Input - First item data:', agendaItems[0]);
    console.log('PDF Input - All start times:', agendaItems.map(item => ({ id: item.id, title: item.title, startTime: item.startTime })));

    const dayTitles = {
      'day-1': 'Day 1: Monday, September 9, 2025',
      'day-2': 'Day 2: Tuesday, September 10, 2025', 
      'day-3': 'Day 3: Wednesday, September 11, 2025',
      'day-4': 'Day 4: Thursday, September 12, 2025',
      'day-5': 'Day 5: Friday, September 13, 2025'
    };
    
    // Group agenda items by day and sort by actual start time (not database position)
    const agendaByDay: { [key: string]: { title: string; startTime: string; items: AgendaItem[] } } = {};
    
    agendaItems.forEach(item => {
      if (!agendaByDay[item.dayId]) {
        agendaByDay[item.dayId] = {
          title: dayTitles[item.dayId as keyof typeof dayTitles] || item.dayId,
          startTime: '09:00', // Default, will be updated below
          items: []
        };
      }
      agendaByDay[item.dayId].items.push(item);
    });
    
    // Sort items by actual start time within each day (not position) for correct chronological order
    Object.values(agendaByDay).forEach(day => {
      day.items.sort((a, b) => {
        // Convert time to minutes for proper sorting
        const timeToMinutes = (time: string) => {
          const [hours, minutes] = time.split(':').map(Number);
          return hours * 60 + minutes;
        };
        
        const aTime = timeToMinutes(a.startTime || '00:00');
        const bTime = timeToMinutes(b.startTime || '00:00');
        return aTime - bTime;
      });
      
      // Use the start time of the first session as the day start time
      if (day.items.length > 0 && day.items[0].startTime) {
        day.startTime = day.items[0].startTime;
        console.log(`Day ${day.title} start time set to:`, day.startTime);
      }
    });

    // Get current date for PDF generation timestamp
    const generationDate = new Date().toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    });

    // Create a printable HTML page
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to download the PDF');
      return;
    }

    let htmlContent = `
      <html>
        <head>
          <title>Tangoo Sync Summit 2025 - Complete Agenda</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
            
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body { 
              font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #1a1a1a;
              background: white;
            }
            
            /* Cover Page Styles */
            .cover-page {
              height: 100vh;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              text-align: center;
              background: linear-gradient(135deg, #FF6A00 0%, #FF8533 50%, #003366 100%);
              color: white;
              page-break-after: always;
              position: relative;
              overflow: hidden;
            }
            
            .cover-page::before {
              content: '';
              position: absolute;
              top: 0;
              left: 0;
              right: 0;
              bottom: 0;
              background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)"/></svg>');
              opacity: 0.3;
            }
            
            .cover-content {
              position: relative;
              z-index: 1;
              max-width: 800px;
              padding: 40px;
            }
            
            .main-title {
              font-size: 2.8rem;
              font-weight: 700;
              margin-bottom: 0.8rem;
              text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
              letter-spacing: -0.5px;
            }
            
            .subtitle {
              font-size: 1.5rem;
              font-weight: 300;
              margin-bottom: 1.5rem;
              opacity: 0.95;
              font-style: italic;
            }
            
            .event-details {
              background: rgba(255,255,255,0.15);
              backdrop-filter: blur(10px);
              padding: 2rem;
              border-radius: 20px;
              margin: 2rem 0;
              border: 1px solid rgba(255,255,255,0.2);
            }
            
            .event-date {
              font-size: 1.2rem;
              font-weight: 600;
              margin-bottom: 0.8rem;
            }
            
            .event-location {
              font-size: 1rem;
              font-weight: 400;
              margin-bottom: 1.2rem;
            }
            
            .event-description {
              font-size: 0.9rem;
              line-height: 1.6;
              max-width: 550px;
              margin: 0 auto;
              opacity: 0.9;
            }
            
            .generation-info {
              position: absolute;
              bottom: 40px;
              left: 50%;
              transform: translateX(-50%);
              font-size: 0.9rem;
              opacity: 0.8;
              background: rgba(0,0,0,0.2);
              padding: 10px 20px;
              border-radius: 25px;
              backdrop-filter: blur(5px);
            }
            
            /* Content Pages Styles */
            .content-page {
              padding: 30px 40px;
              margin: 0;
            }
            
            .page-header {
              text-align: center;
              margin-bottom: 40px;
              padding-bottom: 20px;
              border-bottom: 3px solid #FF6A00;
            }
            
            .page-title {
              font-size: 1.6rem;
              font-weight: 600;
              color: #003366;
              margin-bottom: 0.4rem;
            }
            
            .page-subtitle {
              font-size: 0.95rem;
              color: #666;
              font-weight: 400;
            }
            
            .day-section {
              margin-bottom: 50px;
              page-break-inside: avoid;
            }
            
            .day-header {
              background: linear-gradient(135deg, #003366, #004080);
              color: white;
              padding: 20px 25px;
              border-radius: 12px;
              margin-bottom: 25px;
              position: relative;
              overflow: hidden;
            }
            
            .day-header::before {
              content: '';
              position: absolute;
              top: 0;
              right: 0;
              width: 100px;
              height: 100%;
              background: linear-gradient(45deg, transparent, rgba(255,106,0,0.2));
            }
            
            .day-title {
              font-size: 1.2rem;
              font-weight: 600;
              margin-bottom: 0.4rem;
              position: relative;
              z-index: 1;
            }
            
            .day-time {
              font-size: 0.85rem;
              opacity: 0.9;
              font-weight: 400;
              position: relative;
              z-index: 1;
            }
            
            .session-item {
              background: white;
              border: 1px solid #e5e7eb;
              border-radius: 8px;
              padding: 18px;
              margin-bottom: 16px;
              box-shadow: 0 1px 3px rgba(0,0,0,0.1);
              page-break-inside: avoid;
              position: relative;
              overflow: hidden;
              transition: all 0.2s ease;
            }
            
            .session-item:hover {
              box-shadow: 0 4px 12px rgba(255,106,0,0.15);
              border-color: #FF6A00;
            }
            
            .session-item::before {
              content: '';
              position: absolute;
              left: 0;
              top: 0;
              bottom: 0;
              width: 5px;
              background: linear-gradient(135deg, #FF6A00, #FF8533);
            }
            
            .session-title {
              font-size: 1rem;
              font-weight: 600;
              color: #1a1a1a;
              margin-bottom: 8px;
              margin-left: 12px;
              line-height: 1.4;
            }
            
            .session-time {
              color: #FF6A00;
              font-weight: 600;
              font-size: 0.85rem;
              margin-bottom: 12px;
              margin-left: 12px;
              display: flex;
              align-items: center;
              gap: 6px;
            }
            
            .session-time::before {
              content: '🕐';
              font-size: 0.9rem;
            }
            
            .session-details {
              margin-left: 12px;
              display: grid;
              gap: 8px;
            }
            
            .session-field {
              display: flex;
              gap: 8px;
              align-items: flex-start;
            }
            
            .field-label {
              font-weight: 600;
              color: #374151;
              min-width: 80px;
              font-size: 0.8rem;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            
            .field-value {
              color: #4b5563;
              line-height: 1.5;
              flex: 1;
              font-size: 0.85rem;
            }
            
            .resource-links {
              margin-top: 12px;
              padding-top: 12px;
              border-top: 1px solid #f3f4f6;
              display: flex;
              gap: 8px;
              flex-wrap: wrap;
            }
            
            .resource-link {
              background: linear-gradient(135deg, #f8fafc, #f1f5f9);
              border: 1px solid #e2e8f0;
              padding: 4px 10px;
              border-radius: 4px;
              font-size: 0.75rem;
              color: #475569;
              text-decoration: none;
              display: flex;
              align-items: center;
              gap: 4px;
              transition: all 0.2s ease;
            }
            
            .resource-link:hover {
              background: linear-gradient(135deg, #FF6A00, #FF8533);
              color: white;
              border-color: #FF6A00;
            }
            
            .resource-link::before {
              content: '🔗';
              font-size: 0.8rem;
            }
            
            @media print {
              body {
                margin: 0;
                padding: 0;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              
              .cover-page, .day-section, .session-item {
                page-break-inside: avoid;
              }
              
              .content-page {
                padding: 20px 30px;
              }
              
              .main-title {
                font-size: 2.4rem;
              }
              
              .subtitle {
                font-size: 1.3rem;
              }
              
              .session-item:hover {
                box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                border-color: #e5e7eb;
              }
              
              .resource-link:hover {
                background: linear-gradient(135deg, #f8fafc, #f1f5f9);
                color: #475569;
                border-color: #e2e8f0;
              }
            }
          </style>
        </head>
        <body>
          <!-- Cover Page -->
          <div class="cover-page">
            <div class="cover-content">
              <h1 class="main-title">Tangoo Sync Summit 2025</h1>
              <p class="subtitle">ETNA RISING</p>
              
              <div class="event-details">
                <div class="event-date">September 9-13, 2025</div>
                <div class="event-location">Sicily, Italy • Slopes of Mount Etna</div>
                <div class="event-description">
                  This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, 
                  a team of brave Tangooers and select partners will come together. They came for alignment, 
                  but they'll leave as a team forged in fire.
                </div>
              </div>
            </div>
            
            <div class="generation-info">
              PDF generated on ${generationDate}
            </div>
          </div>
          
          <!-- Content Pages -->
          <div class="content-page">
            <div class="page-header">
              <h1 class="page-title">Complete Summit Agenda</h1>
              <p class="page-subtitle">Detailed session schedule with all information</p>
            </div>
    `;

    // Generate content for each day in chronological order
    const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
    
    dayOrder.forEach(dayId => {
      if (agendaByDay[dayId]) {
        const dayData = agendaByDay[dayId];
        htmlContent += `
          <div class="day-section">
            <div class="day-header">
              <div class="day-title">${dayData.title}</div>
              <div class="day-time">Sessions start at ${dayData.startTime}</div>
            </div>
        `;
        
        let currentTime = timeToMinutes(dayData.startTime);
        
        dayData.items.forEach((item) => {
          // Use actual session start time if available, otherwise calculate from position
          const startTime = item.startTime || minutesToTime(currentTime);
          const endTime = item.endTime || minutesToTime(currentTime + item.duration);
          console.log(`Session "${item.title}" times:`, { startTime, endTime, itemStartTime: item.startTime });
          
          htmlContent += `
            <div class="session-item">
              <div class="session-title">${item.title}</div>
              <div class="session-time">${startTime} - ${endTime} (${item.duration} minutes)</div>
              <div class="session-details">
          `;
          
          // Add all non-empty fields
          if (item.objective && item.objective.trim()) {
            htmlContent += `
              <div class="session-field">
                <div class="field-label">Objective:</div>
                <div class="field-value">${item.objective}</div>
              </div>
            `;
          }
          
          if (item.description && item.description.trim()) {
            htmlContent += `
              <div class="session-field">
                <div class="field-label">Description:</div>
                <div class="field-value">${item.description}</div>
              </div>
            `;
          }
          
          if (item.facilitator && item.facilitator.trim()) {
            htmlContent += `
              <div class="session-field">
                <div class="field-label">Facilitator:</div>
                <div class="field-value">${item.facilitator}</div>
              </div>
            `;
          }
          
          // Add resource links if they exist
          const resourceLinks = [];
          if (item.clickupUrl && item.clickupUrl.trim()) {
            resourceLinks.push(`<a href="${item.clickupUrl}" class="resource-link">ClickUp Board</a>`);
          }
          if (item.notesUrl && item.notesUrl.trim()) {
            resourceLinks.push(`<a href="${item.notesUrl}" class="resource-link">Session Notes</a>`);
          }
          if (item.slidesUrl && item.slidesUrl.trim()) {
            resourceLinks.push(`<a href="${item.slidesUrl}" class="resource-link">Presentation Slides</a>`);
          }
          
          if (resourceLinks.length > 0) {
            htmlContent += `
              <div class="resource-links">
                ${resourceLinks.join('')}
              </div>
            `;
          }
          
          htmlContent += `
              </div>
            </div>
          `;
          
          currentTime += item.duration;
        });
        
        htmlContent += '</div>';
      }
    });

    htmlContent += `
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    // Create a blob and trigger download with better filename
    const fileName = `Tangoo_Sync_Summit_2025_Agenda_${new Date().toISOString().slice(0, 10)}.pdf`;
    
    // Wait for content to load, then show in browser (no auto-download)
    printWindow.onload = () => {
      setTimeout(() => {
        // Focus the window to ensure it's visible
        printWindow.focus();
        
        // Add a print button for user convenience
        const printButtonHtml = `
          <div style="position: fixed; top: 20px; right: 20px; z-index: 1000;">
            <button onclick="window.print()" style="
              background: linear-gradient(135deg, #FF6A00, #FF8533);
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 8px;
              font-weight: 600;
              cursor: pointer;
              box-shadow: 0 4px 12px rgba(255,106,0,0.3);
              transition: all 0.2s ease;
            " onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
              🖨️ Print / Save as PDF
            </button>
          </div>
        `;
        
        printWindow.document.body.insertAdjacentHTML('afterbegin', printButtonHtml);
      }, 500);
    };
    
    console.log('Enhanced PDF generation completed successfully!');
    
  } catch (error) {
    console.error('Error generating PDF:', error);
    alert('Error generating PDF. Please try again.');
  }
};



// Helper functions
const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
};
