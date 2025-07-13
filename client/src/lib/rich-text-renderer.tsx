import React from 'react';

export function renderRichText(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');
  
  return lines.map((line, lineIdx) => {
    if (!line.trim()) {
      return <div key={lineIdx} className="mb-1" />;
    }

    // Process the line for formatting
    let formattedLine = line;
    const segments: React.ReactNode[] = [];
    let lastIndex = 0;

    // Find all formatting patterns: **bold**, *italic*, • bullet points
    const patterns = [
      { regex: /\*\*(.*?)\*\*/g, tag: 'bold' },
      { regex: /\*(.*?)\*/g, tag: 'italic' },
    ];

    let allMatches: Array<{ start: number; end: number; tag: string; content: string }> = [];

    // Collect all matches
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.regex.exec(formattedLine)) !== null) {
        allMatches.push({
          start: match.index,
          end: match.index + match[0].length,
          tag: pattern.tag,
          content: match[1]
        });
      }
    });

    // Sort matches by position
    allMatches.sort((a, b) => a.start - b.start);

    // Build segments
    allMatches.forEach((match, idx) => {
      // Add text before this match
      if (match.start > lastIndex) {
        segments.push(formattedLine.substring(lastIndex, match.start));
      }

      // Add formatted content
      if (match.tag === 'bold') {
        segments.push(<strong key={`${lineIdx}-${idx}`} className="font-semibold">{match.content}</strong>);
      } else if (match.tag === 'italic') {
        segments.push(<em key={`${lineIdx}-${idx}`} className="italic">{match.content}</em>);
      }

      lastIndex = match.end;
    });

    // Add remaining text
    if (lastIndex < formattedLine.length) {
      segments.push(formattedLine.substring(lastIndex));
    }

    // If no formatting found, just use the original line
    if (segments.length === 0) {
      segments.push(formattedLine);
    }

    // Handle bullet points
    const isBulletPoint = line.trim().startsWith('•') || line.trim().startsWith('-');
    
    return (
      <div key={lineIdx} className={`mb-1 ${isBulletPoint ? 'flex items-start' : ''}`}>
        {isBulletPoint ? (
          <>
            <span className="text-orange-500 mr-2 mt-0.5 flex-shrink-0">•</span>
            <span className="flex-1">{segments}</span>
          </>
        ) : (
          <>{segments}</>
        )}
      </div>
    );
  });
}

export function stripRichTextFormatting(text: string): string {
  if (!text) return '';
  
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold
    .replace(/\*(.*?)\*/g, '$1')     // Remove italic
    .replace(/^[•-]\s*/gm, '');      // Remove bullet points
}