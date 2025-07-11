import type { AgendaItem } from '@shared/schema';

export const downloadPDF = async (agendaItems?: AgendaItem[]) => {
  try {
    if (!agendaItems || agendaItems.length === 0) {
      alert('No agenda items available for export.');
      return;
    }

    console.log('Starting PDF generation with', agendaItems.length, 'items');

    const dayTitles = {
      'day-1': 'Day 1: Sep 9',
      'day-2': 'Day 2: Sep 10', 
      'day-3': 'Day 3: Sep 11',
      'day-4': 'Day 4: Sep 12',
      'day-5': 'Day 5: Sep 13'
    };
    
    const dayStartTimes = {
      'day-1': '16:30',
      'day-2': '08:00',
      'day-3': '09:30', 
      'day-4': '09:00',
      'day-5': '09:30'
    };

    // Group agenda items by day
    const agendaByDay: { [key: string]: { title: string; startTime: string; items: AgendaItem[] } } = {};
    
    agendaItems.forEach(item => {
      if (!agendaByDay[item.dayId]) {
        agendaByDay[item.dayId] = {
          title: dayTitles[item.dayId as keyof typeof dayTitles] || item.dayId,
          startTime: dayStartTimes[item.dayId as keyof typeof dayStartTimes] || '09:00',
          items: []
        };
      }
      agendaByDay[item.dayId].items.push(item);
    });
    
    // Sort items by position within each day
    Object.values(agendaByDay).forEach(day => {
      day.items.sort((a, b) => a.position - b.position);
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
          <title>Tangoo Sync Summit 2025 - Agenda</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              padding: 20px; 
              line-height: 1.6;
              color: #333;
            }
            .header { 
              text-align: center; 
              margin-bottom: 30px; 
            }
            .title { 
              color: #FF6A00; 
              font-size: 24px; 
              font-weight: bold; 
              margin-bottom: 10px;
            }
            .subtitle { 
              color: #003366; 
              font-size: 18px; 
              margin-bottom: 20px;
            }
            .day-section { 
              margin-bottom: 30px; 
              page-break-inside: avoid;
            }
            .day-title { 
              color: #003366; 
              font-size: 16px; 
              font-weight: bold; 
              border-bottom: 2px solid #FF6A00; 
              padding-bottom: 5px;
              margin-bottom: 10px;
            }
            .day-time { 
              color: #666; 
              font-size: 12px; 
              margin-bottom: 15px;
            }
            .item { 
              margin-bottom: 20px; 
              padding: 15px; 
              border: 1px solid #ddd; 
              border-radius: 8px;
              page-break-inside: avoid;
            }
            .item-title { 
              font-weight: bold; 
              font-size: 14px; 
              margin-bottom: 5px;
            }
            .item-time { 
              color: #FF6A00; 
              font-weight: bold; 
              font-size: 12px; 
              margin-bottom: 8px;
            }
            .item-field { 
              font-size: 11px; 
              margin-bottom: 5px;
            }
            .item-label { 
              font-weight: bold;
            }
            @media print {
              body { margin: 0; padding: 15px; }
              .item { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">Tangoo Sync Summit 2025 - Agenda</div>
            <div class="subtitle">ETNA RISING</div>
            <div style="color: #666; font-size: 12px;">September 9-13, 2025 | Sicily, Italy</div>
          </div>
    `;

    Object.entries(agendaByDay).forEach(([dayId, dayData]) => {
      htmlContent += `
        <div class="day-section">
          <div class="day-title">${dayData.title}</div>
          <div class="day-time">Starting at ${dayData.startTime}</div>
      `;
      
      let currentTime = timeToMinutes(dayData.startTime);
      
      dayData.items.forEach((item) => {
        const startTime = minutesToTime(currentTime);
        const endTime = minutesToTime(currentTime + item.duration);
        
        htmlContent += `
          <div class="item">
            <div class="item-title">${item.title}</div>
            <div class="item-time">${startTime} - ${endTime} (${item.duration} minutes)</div>
            <div class="item-field"><span class="item-label">Objective:</span> ${item.objective}</div>
            <div class="item-field"><span class="item-label">Description:</span> ${item.description}</div>
            ${item.facilitator ? `<div class="item-field"><span class="item-label">Facilitator:</span> ${item.facilitator}</div>` : ''}
          </div>
        `;
        
        currentTime += item.duration;
      });
      
      htmlContent += '</div>';
    });

    htmlContent += `
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    // Wait for content to load then trigger print
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    };
    
    console.log('PDF generation completed successfully!');
    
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
