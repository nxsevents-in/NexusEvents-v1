import React from 'react';
import {
  FileText,
  FileSpreadsheet,
  FileImage,
  FileVideo,
  FileArchive,
  FileCode,
  File as FileGeneric,
} from 'lucide-react';

export type FileType =
  | 'pdf'
  | 'image'
  | 'video'
  | 'sheet'
  | 'slides'
  | 'doc'
  | 'archive'
  | 'code'
  | 'other';

export const getFileTypeFromName = (fileName: string): FileType => {
  const ext = (fileName.split('.').pop() || '').toLowerCase();

  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'heic'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'webm', 'mkv', 'avi'].includes(ext)) return 'video';
  if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) return 'sheet';
  if (['ppt', 'pptx', 'key'].includes(ext)) return 'slides';
  if (['doc', 'docx', 'rtf', 'odt', 'txt', 'md'].includes(ext)) return 'doc';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'java', 'kt', 'go', 'rs', 'php', 'rb', 'c', 'cpp', 'cs'].includes(ext)) {
    return 'code';
  }

  return 'other';
};

export interface FileTypeIconProps {
  fileName: string;
  className?: string;
}

export const FileTypeIcon: React.FC<FileTypeIconProps> = ({ fileName, className }) => {
  const type = getFileTypeFromName(fileName);

  switch (type) {
    case 'pdf':
      return <FileText className={className} />;
    case 'image':
      return <FileImage className={className} />;
    case 'video':
      return <FileVideo className={className} />;
    case 'sheet':
      return <FileSpreadsheet className={className} />;
    case 'slides':
      return <FileText className={className} />;
    case 'doc':
      return <FileText className={className} />;
    case 'archive':
      return <FileArchive className={className} />;
    case 'code':
      return <FileCode className={className} />;
    case 'other':
    default:
      return <FileGeneric className={className} />;
  }
};

