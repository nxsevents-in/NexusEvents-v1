import React, { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import { Bold, Italic, List, ListOrdered, AlignLeft, AlignCenter, AlignRight, Quote } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = "Start writing...",
  className = "",
  readOnly = false
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder,
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
    ],
    content: value,
    editable: !readOnly,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  // Update editor content when value prop changes
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value);
    }
  }, [editor, value]);

  if (!editor) {
    return null;
  }

  const MenuBar = () => {
    if (readOnly) return null;

    return (
      <div className="flex items-center gap-1 p-2 border-b border-gray-100/50 dark:border-gray-800/50 bg-white/30 dark:bg-gray-950/30 backdrop-blur-md overflow-x-auto no-scrollbar scroll-smooth whitespace-nowrap">
        <div className="flex items-center gap-1 bg-gray-500/5 dark:bg-white/5 p-1 rounded-xl border border-white/20 dark:border-white/5 shadow-sm shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive('bold') ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <Bold className="w-4 h-4" />
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive('italic') ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <Italic className="w-4 h-4" />
          </Button>
        </div>

        <div className="w-px h-6 bg-gray-200/50 dark:bg-gray-800/50 mx-0.5 shrink-0" />

        <div className="flex items-center gap-1 bg-gray-500/5 dark:bg-white/5 p-1 rounded-xl border border-white/20 dark:border-white/5 shadow-sm shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive('bulletList') ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <List className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive('orderedList') ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <ListOrdered className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive('blockquote') ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <Quote className="w-4 h-4" />
          </Button>
        </div>

        <div className="w-px h-6 bg-gray-200/50 dark:bg-gray-800/50 mx-0.5 shrink-0" />

        <div className="flex items-center gap-1 bg-gray-500/5 dark:bg-white/5 p-1 rounded-xl border border-white/20 dark:border-white/5 shadow-sm shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive({ textAlign: 'left' }) ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <AlignLeft className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive({ textAlign: 'center' }) ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <AlignCenter className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${editor.isActive({ textAlign: 'right' }) ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-white/50 dark:hover:bg-white/5'}`}
          >
            <AlignRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className={`border-0 rounded-md overflow-hidden bg-transparent ${className}`}>
      <MenuBar />
      <EditorContent 
        editor={editor} 
        className={`prose prose-base max-w-none p-5 min-h-[150px] focus:outline-none overflow-y-auto max-h-[400px] [&_.ProseMirror]:min-h-[150px] [&_.ProseMirror]:outline-none [&_.ProseMirror_h2]:text-xl [&_.ProseMirror_h2]:font-bold [&_.ProseMirror_h2]:mb-4 [&_.ProseMirror_h2]:mt-6 prose-gray dark:prose-invert [&_.ProseMirror_p]:text-base [&_.ProseMirror_p]:leading-relaxed [&_.ProseMirror_p]:text-gray-800 [&_.ProseMirror_p]:dark:text-gray-200 [&_.ProseMirror_strong]:text-gray-900 [&_.ProseMirror_strong]:dark:text-gray-50 [&_.ProseMirror_blockquote]:border-l-4 [&_.ProseMirror_blockquote]:border-blue-500/50 [&_.ProseMirror_blockquote]:bg-blue-50/20 [&_.ProseMirror_blockquote]:dark:bg-blue-900/10 [&_.ProseMirror_blockquote]:px-4 [&_.ProseMirror_blockquote]:py-2 [&_.ProseMirror_blockquote]:rounded-r-lg ${
          readOnly ? 'bg-gray-50/50 dark:bg-gray-900/50' : 'bg-transparent'
        }`}
      />
    </div>
  );
};

export default RichTextEditor;
