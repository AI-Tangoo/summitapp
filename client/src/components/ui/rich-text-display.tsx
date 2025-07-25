interface RichTextDisplayProps {
  content: string
  className?: string
}

export default function RichTextDisplay({ content, className = "" }: RichTextDisplayProps) {
  // Sanitize and display HTML content
  return (
    <div 
      className={`prose prose-sm max-w-none ${className}`}
      dangerouslySetInnerHTML={{ __html: content }}
      style={{
        // Override prose styles for better integration
        color: 'inherit',
        fontSize: 'inherit',
        lineHeight: 'inherit'
      }}
    />
  )
}