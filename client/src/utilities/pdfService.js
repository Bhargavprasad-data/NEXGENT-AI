import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

class PDFService {
  constructor() {
    this.doc = new jsPDF();
    this.currentY = 20;
    this.pageHeight = 280; // A4 page height in mm
    this.margin = 20;
    this.lineHeight = 7;
  }

  // Check if we need a new page
  checkNewPage(additionalHeight = 0) {
    if (this.currentY + additionalHeight > this.pageHeight) {
      this.doc.addPage();
      this.currentY = 20;
      return true;
    }
    return false;
  }

  // Add title to PDF
  addTitle(title, fontSize = 16) {
    this.checkNewPage(10);
    this.doc.setFontSize(fontSize);
    this.doc.setFont(undefined, 'bold');
    this.doc.text(title, this.margin, this.currentY);
    this.currentY += 10;
    this.doc.setFont(undefined, 'normal');
  }

  // Add subtitle to PDF
  addSubtitle(subtitle, fontSize = 12) {
    this.checkNewPage(8);
    this.doc.setFontSize(fontSize);
    this.doc.setFont(undefined, 'bold');
    this.doc.text(subtitle, this.margin, this.currentY);
    this.currentY += 8;
    this.doc.setFont(undefined, 'normal');
  }

  // Add text content to PDF
  addText(text, fontSize = 10, color = 'black') {
    if (!text) return;
    
    this.doc.setFontSize(fontSize);
    this.doc.setTextColor(color);
    
    // Split text into lines that fit the page width
    const maxWidth = 170; // A4 width minus margins
    const lines = this.doc.splitTextToSize(text, maxWidth);
    
    this.checkNewPage(lines.length * this.lineHeight);
    
    lines.forEach(line => {
      this.doc.text(line, this.margin, this.currentY);
      this.currentY += this.lineHeight;
    });
    
    this.currentY += 2; // Add some spacing
    this.doc.setTextColor('black');
  }

  // Add key-value pairs
  addKeyValue(key, value, fontSize = 10) {
    if (!value) return;
    
    this.checkNewPage(8);
    this.doc.setFontSize(fontSize);
    this.doc.setFont(undefined, 'bold');
    this.doc.text(`${key}:`, this.margin, this.currentY);
    
    const valueText = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
    const maxWidth = 120;
    const lines = this.doc.splitTextToSize(valueText, maxWidth);
    
    this.checkNewPage(lines.length * this.lineHeight);
    
    this.doc.setFont(undefined, 'normal');
    lines.forEach(line => {
      this.doc.text(line, this.margin + 30, this.currentY);
      this.currentY += this.lineHeight;
    });
    
    this.currentY += 3;
  }

  // Add section divider
  addDivider() {
    this.checkNewPage(5);
    this.doc.setDrawColor(200, 200, 200);
    this.doc.line(this.margin, this.currentY, 190, this.currentY);
    this.currentY += 5;
  }

  // Generate comprehensive project report PDF
  generateProjectReport(data) {
    const {
      projectPlan,
      functionalRequirements,
      nonFunctionalRequirements,
      validationReport,
      messages,
      functionalMessages,
      nonFunctionalMessages,
      validatorMessages
    } = data;

    // Reset document
    this.doc = new jsPDF();
    this.currentY = 20;

    // Add header
    this.addTitle('AI NexGent - Comprehensive Project Report', 18);
    this.addText(`Generated on: ${new Date().toLocaleDateString()}`, 10, '#666');
    this.addDivider();

    // Project Overview Section
    if (projectPlan) {
      this.addSubtitle('1. Project Overview');
      
      if (projectPlan.project_name) {
        this.addKeyValue('Project Name', projectPlan.project_name);
      }
      
      if (projectPlan.description) {
        this.addKeyValue('Description', projectPlan.description);
      }

      // Project Plan Details
      Object.entries(projectPlan).forEach(([key, value]) => {
        if (['project_name', 'description'].includes(key) || !value) return;
        
        const formattedKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        this.addKeyValue(formattedKey, value);
      });
      
      this.addDivider();
    }

    // Development Messages Section
    if (messages && messages.length > 0) {
      this.addSubtitle('2. Development Planning Conversation');
      messages.forEach((message, index) => {
        const sender = message.role === 'user' ? 'User' : 'AI Assistant';
        this.addText(`${sender}: ${message.content}`, 9, message.role === 'user' ? '#0066cc' : '#333');
        this.currentY += 2;
      });
      this.addDivider();
    }

    // Functional Requirements Section
    if (functionalRequirements) {
      this.addSubtitle('3. Functional Requirements');
      
      if (functionalRequirements.project_name) {
        this.addKeyValue('Project Name', functionalRequirements.project_name);
      }
      
      if (functionalRequirements.summary) {
        this.addKeyValue('Summary', functionalRequirements.summary);
      }

      // Functional Requirements Details
      Object.entries(functionalRequirements).forEach(([key, value]) => {
        if (['project_name', 'summary'].includes(key) || !value) return;
        
        const formattedKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        this.addKeyValue(formattedKey, value);
      });
      
      this.addDivider();
    }

    // Functional Requirements Messages
    if (functionalMessages && functionalMessages.length > 0) {
      this.addSubtitle('4. Functional Requirements Discussion');
      functionalMessages.forEach((message, index) => {
        const sender = message.role === 'user' ? 'User' : 'AI Assistant';
        this.addText(`${sender}: ${message.content}`, 9, message.role === 'user' ? '#0066cc' : '#333');
        this.currentY += 2;
      });
      this.addDivider();
    }

    // Non-Functional Requirements Section
    if (nonFunctionalRequirements) {
      this.addSubtitle('5. Non-Functional Requirements');
      
      if (nonFunctionalRequirements.project_name) {
        this.addKeyValue('Project Name', nonFunctionalRequirements.project_name);
      }
      
      if (nonFunctionalRequirements.summary) {
        this.addKeyValue('Summary', nonFunctionalRequirements.summary);
      }

      // Non-Functional Requirements Details
      Object.entries(nonFunctionalRequirements).forEach(([key, value]) => {
        if (['project_name', 'summary'].includes(key) || !value) return;
        
        const formattedKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        this.addKeyValue(formattedKey, value);
      });
      
      this.addDivider();
    }

    // Non-Functional Requirements Messages
    if (nonFunctionalMessages && nonFunctionalMessages.length > 0) {
      this.addSubtitle('6. Non-Functional Requirements Discussion');
      nonFunctionalMessages.forEach((message, index) => {
        const sender = message.role === 'user' ? 'User' : 'AI Assistant';
        this.addText(`${sender}: ${message.content}`, 9, message.role === 'user' ? '#0066cc' : '#333');
        this.currentY += 2;
      });
      this.addDivider();
    }

    // Validation Report Section
    if (validationReport) {
      this.addSubtitle('7. Project Validation Report');
      
      if (validationReport.project_name) {
        this.addKeyValue('Project Name', validationReport.project_name);
      }
      
      if (validationReport.concept_summary) {
        this.addKeyValue('Concept Summary', validationReport.concept_summary);
      }

      // Validation Areas
      const validationAreas = [
        'market_validation',
        'business_model',
        'technical_feasibility',
        'risk_assessment',
        'success_metrics',
        'validation_methods'
      ];

      validationAreas.forEach(area => {
        if (validationReport[area]) {
          const areaData = validationReport[area];
          const formattedArea = area.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
          
          this.addSubtitle(`${formattedArea}`, 11);
          
          if (areaData.confidence_level) {
            this.addKeyValue('Confidence Level', areaData.confidence_level);
          }
          
          if (areaData.current_status) {
            this.addKeyValue('Current Status', areaData.current_status);
          }
          
          if (areaData.validation_needed) {
            this.addKeyValue('Validation Needed', areaData.validation_needed);
          }
          
          if (areaData.recommendations) {
            this.addKeyValue('Recommendations', areaData.recommendations);
          }
        }
      });
      
      this.addDivider();
    }

    // Validator Messages Section
    if (validatorMessages && validatorMessages.length > 0) {
      this.addSubtitle('8. Validation Discussion');
      validatorMessages.forEach((message, index) => {
        const sender = message.sender === 'user' ? 'User' : 'AI Assistant';
        this.addText(`${sender}: ${message.text}`, 9, message.sender === 'user' ? '#0066cc' : '#333');
        this.currentY += 2;
      });
      this.addDivider();
    }

    // Add summary section
    this.addSubtitle('9. Executive Summary');
    this.addText('This comprehensive report contains all project planning, requirements analysis, and validation data generated through the AI NexGent system. The report includes:', 10);
    this.addText('• Complete project planning and development strategy', 10);
    this.addText('• Detailed functional and non-functional requirements', 10);
    this.addText('• Comprehensive validation analysis and risk assessment', 10);
    this.addText('• Full conversation history with AI assistants', 10);
    this.addText('• Recommendations for project implementation', 10);

    // Add footer
    this.checkNewPage(15);
    this.addText('--- End of Report ---', 10, '#666');
    this.addText('Generated by AI NexGent Project Management System', 8, '#999');
    this.addText('For questions or support, contact the development team.', 8, '#999');

    return this.doc;
  }

  // Download PDF
  downloadPDF(filename = 'project-report.pdf') {
    this.doc.save(filename);
  }

  // Generate and download PDF
  generateAndDownload(data, filename = 'project-report.pdf') {
    this.generateProjectReport(data);
    this.downloadPDF(filename);
  }
}

export default PDFService;
