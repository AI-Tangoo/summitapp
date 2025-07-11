import type { AgendaItem } from '@shared/schema';

declare global {
  interface Window {
    jsPDF: any;
    html2canvas: any;
  }
}

export const downloadPDF = async (agendaItems?: AgendaItem[]) => {
  try {
    if (!agendaItems || agendaItems.length === 0) {
      alert('No agenda items available for export.');
      return;
    }

    console.log('Starting PDF generation with', agendaItems.length, 'items');

    // Dynamically load jsPDF and html2canvas with better error handling
    if (!window.jsPDF) {
      console.log('Loading jsPDF...');
      const jsPDFScript = document.createElement('script');
      jsPDFScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      document.head.appendChild(jsPDFScript);
      
      await new Promise((resolve, reject) => {
        jsPDFScript.onload = () => {
          console.log('jsPDF loaded successfully');
          resolve(true);
        };
        jsPDFScript.onerror = () => {
          console.error('Failed to load jsPDF');
          reject(new Error('Failed to load jsPDF'));
        };
        // Timeout after 10 seconds
        setTimeout(() => reject(new Error('jsPDF loading timeout')), 10000);
      });
    }

    if (!window.html2canvas) {
      console.log('Loading html2canvas...');
      const html2canvasScript = document.createElement('script');
      html2canvasScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
      document.head.appendChild(html2canvasScript);
      
      await new Promise((resolve, reject) => {
        html2canvasScript.onload = () => {
          console.log('html2canvas loaded successfully');
          resolve(true);
        };
        html2canvasScript.onerror = () => {
          console.error('Failed to load html2canvas');
          reject(new Error('Failed to load html2canvas'));
        };
        // Timeout after 10 seconds
        setTimeout(() => reject(new Error('html2canvas loading timeout')), 10000);
      });
    }

    // Group agenda items by day
    const agendaByDay: { [key: string]: { title: string; startTime: string; items: AgendaItem[] } } = {};
    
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

    // Create a temporary element for PDF generation
    const element = document.createElement('div');
    element.style.padding = '20px';
    element.style.backgroundColor = 'white';
    element.style.fontFamily = 'Inter, sans-serif';
    
    let htmlContent = `
      <h1 style="color: #FF6A00; text-align: center; margin-bottom: 20px;">Tangoo Sync Summit 2025 - Agenda</h1>
      <h2 style="color: #003366; text-align: center; margin-bottom: 30px;">ETNA RISING</h2>
    `;

    Object.entries(agendaByDay).forEach(([dayId, dayData]) => {
      htmlContent += `
        <div style="margin-bottom: 30px; page-break-inside: avoid;">
          <h3 style="color: #003366; border-bottom: 2px solid #FF6A00; padding-bottom: 5px;">${dayData.title}</h3>
          <p style="color: #666; margin-bottom: 15px;">Starting at ${dayData.startTime}</p>
      `;

      let currentTime = timeToMinutes(dayData.startTime);
      
      dayData.items.forEach((item) => {
        const startTime = minutesToTime(currentTime);
        const endTime = minutesToTime(currentTime + item.duration);
        
        htmlContent += `
          <div style="margin-bottom: 15px; padding: 10px; border: 1px solid #ddd; border-radius: 5px;">
            <h4 style="margin: 0 0 5px 0; color: #333;">${item.title}</h4>
            <p style="margin: 0 0 5px 0; color: #FF6A00; font-weight: bold;">${startTime} - ${endTime} (${item.duration} min)</p>
            <p style="margin: 0 0 5px 0; color: #666;"><strong>Objective:</strong> ${item.objective}</p>
            <p style="margin: 0 0 5px 0; color: #666;"><strong>Description:</strong> ${item.description}</p>
            ${item.facilitator ? `<p style="margin: 0; color: #666;"><strong>Facilitator:</strong> ${item.facilitator}</p>` : ''}
          </div>
        `;
        
        currentTime += item.duration;
      });

      htmlContent += '</div>';
    });

    element.innerHTML = htmlContent;
    document.body.appendChild(element);

    console.log('Generating canvas...');
    // Generate PDF
    const canvas = await window.html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });

    console.log('Canvas generated, creating PDF...');
    
    // Create PDF with text content instead of canvas to avoid errors
    const pdf = new window.jsPDF.jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    // Set up fonts and styling
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(20);
    pdf.setTextColor(255, 106, 0); // Tangoo orange
    pdf.text('Tangoo Sync Summit 2025 - Agenda', 20, 20);
    
    pdf.setFontSize(16);
    pdf.setTextColor(0, 51, 102); // Tangoo navy
    pdf.text('ETNA RISING', 20, 35);
    
    let yPosition = 50;
    
    // Add agenda content
    Object.entries(agendaByDay).forEach(([dayId, dayData]) => {
      // Check if we need a new page
      if (yPosition > 250) {
        pdf.addPage();
        yPosition = 20;
      }
      
      pdf.setFontSize(14);
      pdf.setTextColor(0, 51, 102);
      pdf.text(dayData.title, 20, yPosition);
      yPosition += 10;
      
      pdf.setFontSize(10);
      pdf.setTextColor(102, 102, 102);
      pdf.text(`Starting at ${dayData.startTime}`, 20, yPosition);
      yPosition += 15;
      
      let currentTime = timeToMinutes(dayData.startTime);
      
      dayData.items.forEach((item) => {
        // Check if we need a new page
        if (yPosition > 260) {
          pdf.addPage();
          yPosition = 20;
        }
        
        const startTime = minutesToTime(currentTime);
        const endTime = minutesToTime(currentTime + item.duration);
        
        pdf.setFontSize(11);
        pdf.setTextColor(0, 0, 0);
        pdf.text(item.title, 20, yPosition);
        yPosition += 7;
        
        pdf.setFontSize(9);
        pdf.setTextColor(255, 106, 0);
        pdf.text(`${startTime} - ${endTime} (${item.duration} min)`, 20, yPosition);
        yPosition += 7;
        
        pdf.setFontSize(8);
        pdf.setTextColor(102, 102, 102);
        
        // Split long text into multiple lines
        const objectiveLines = pdf.splitTextToSize(`Objective: ${item.objective}`, 170);
        pdf.text(objectiveLines, 20, yPosition);
        yPosition += objectiveLines.length * 4;
        
        if (item.description) {
          const descriptionLines = pdf.splitTextToSize(`Description: ${item.description}`, 170);
          pdf.text(descriptionLines, 20, yPosition);
          yPosition += descriptionLines.length * 4;
        }
        
        if (item.facilitator) {
          pdf.text(`Facilitator: ${item.facilitator}`, 20, yPosition);
          yPosition += 4;
        }
        
        yPosition += 5; // Space between items
        currentTime += item.duration;
      });
      
      yPosition += 10; // Space between days
    });

    console.log('Saving PDF...');
    pdf.save('tangoo-sync-summit-agenda.pdf');
    document.body.removeChild(element);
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
