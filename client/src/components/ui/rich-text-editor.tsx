import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import Underline from '@tiptap/extension-underline'
import { Button } from '@/components/ui/button'
import { 
  Bold, 
  Italic, 
  Underline as UnderlineIcon,
  Strikethrough, 
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Undo,
  Redo,
  Palette
} from 'lucide-react'
import { useState, forwardRef, useImperativeHandle } from 'react'

interface RichTextEditorProps {
  content: string
  onChange: (content: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

const RichTextEditor = forwardRef<any, RichTextEditorProps>(({ 
  content, 
  onChange, 
  placeholder = "Type your message...",
  className = "",
  disabled = false
}, ref) => {
  const [linkUrl, setLinkUrl] = useState('')
  const [showLinkInput, setShowLinkInput] = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable built-in underline to avoid conflicts
        underline: false,
      }),
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-500 underline cursor-pointer',
        },
      }),
      TextStyle,
      Color,
      Highlight.configure({
        HTMLAttributes: {
          class: 'bg-yellow-200',
        },
      }),
      Underline,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
    editable: !disabled,
  })

  useImperativeHandle(ref, () => ({
    commands: editor?.commands
  }));

  if (!editor) {
    return null
  }

  const addLink = () => {
    if (linkUrl) {
      editor.chain().focus().setLink({ href: linkUrl }).run()
      setLinkUrl('')
      setShowLinkInput(false)
    }
  }

  const removeLink = () => {
    editor.chain().focus().unsetLink().run()
  }

  const toggleColor = (color: string) => {
    editor.chain().focus().setColor(color).run()
  }

  return (
    <div className={`border rounded-lg ${className}`}>
      {/* Toolbar */}
      <div className="border-b p-2 flex flex-wrap gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={editor.isActive('bold') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <Bold className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={editor.isActive('italic') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <Italic className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={editor.isActive('underline') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <UnderlineIcon className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={editor.isActive('strike') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <Strikethrough className="h-4 w-4" />
        </Button>

        <div className="h-6 w-px bg-gray-300 mx-1" />

        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={editor.isActive('bulletList') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <List className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={editor.isActive('orderedList') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <ListOrdered className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={editor.isActive('blockquote') ? 'bg-gray-200' : ''}
          disabled={disabled}
        >
          <Quote className="h-4 w-4" />
        </Button>

        <div className="h-6 w-px bg-gray-300 mx-1" />

        {/* Color picker */}
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleColor('#FF6A00')}
            className="p-1"
            disabled={disabled}
          >
            <div className="h-4 w-4 rounded bg-orange-500" title="Orange" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleColor('#003366')}
            className="p-1"
            disabled={disabled}
          >
            <div className="h-4 w-4 rounded bg-blue-900" title="Navy" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleColor('#dc2626')}
            className="p-1"
            disabled={disabled}
          >
            <div className="h-4 w-4 rounded bg-red-600" title="Red" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleColor('#059669')}
            className="p-1"
            disabled={disabled}
          >
            <div className="h-4 w-4 rounded bg-emerald-600" title="Green" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().unsetColor().run()}
            className="p-1"
            disabled={disabled}
          >
            <div className="h-4 w-4 rounded bg-gray-900" title="Default" />
          </Button>
        </div>

        <div className="h-6 w-px bg-gray-300 mx-1" />

        {/* Link controls */}
        {showLinkInput ? (
          <div className="flex items-center gap-1">
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="Enter URL..."
              className="text-sm border rounded px-2 py-1 w-32"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addLink()
                }
                if (e.key === 'Escape') {
                  setShowLinkInput(false)
                  setLinkUrl('')
                }
              }}
              autoFocus
              disabled={disabled}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={addLink}
              disabled={disabled}
            >
              ✓
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowLinkInput(false)
                setLinkUrl('')
              }}
              disabled={disabled}
            >
              ✕
            </Button>
          </div>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (editor.isActive('link')) {
                  removeLink()
                } else {
                  setShowLinkInput(true)
                }
              }}
              className={editor.isActive('link') ? 'bg-gray-200' : ''}
              disabled={disabled}
            >
              <LinkIcon className="h-4 w-4" />
            </Button>
          </>
        )}

        <div className="h-6 w-px bg-gray-300 mx-1" />

        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo() || disabled}
        >
          <Undo className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo() || disabled}
        >
          <Redo className="h-4 w-4" />
        </Button>
      </div>

      {/* Editor content */}
      <div className="p-3 min-h-[120px] max-h-[300px] overflow-y-auto">
        <EditorContent 
          editor={editor} 
          className="prose prose-sm max-w-none focus:outline-none"
        />
      </div>
    </div>
  )
});

export default RichTextEditor;