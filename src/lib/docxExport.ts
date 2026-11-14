import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  BorderStyle,
  WidthType,
  ShadingType,
  AlignmentType,
} from 'docx';
import { Conversation, Message } from '@/types';

/**
 * Builds an Executive-Grade Microsoft Word (.docx) Document
 * for a specific document or plan markdown string.
 */
export async function downloadAsDocx(title: string, markdownContent: string, subtitle?: string) {
  const cleanTitle = title.replace(/[#*`_]/g, '').trim() || 'Technical Implementation Plan';
  const lines = markdownContent.split('\n');
  const docChildren: Array<Paragraph | Table> = [];

  // 1. Executive Document Title Block
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: cleanTitle.toUpperCase(),
          bold: true,
          font: 'Calibri',
          size: 36, // 18pt
          color: '003366', // Deep Executive Navy
        }),
      ],
      spacing: { before: 100, after: 120 },
      alignment: AlignmentType.LEFT,
    })
  );

  // Metadata Subtitle Bar
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: subtitle || `Document Type: Technical Document  |  Date: ${new Date().toLocaleDateString(
            'en-US',
            { year: 'numeric', month: 'long', day: 'numeric' }
          )}`,
          font: 'Calibri',
          size: 18, // 9pt
          color: '666666',
          italics: true,
        }),
      ],
      spacing: { after: 300 },
    })
  );

  // Divider Line
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: '_________________________________________________________________________________',
          color: '003366',
          size: 16,
        }),
      ],
      spacing: { after: 300 },
    })
  );

  appendMarkdownToDocChildren(lines, docChildren);

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = cleanTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  downloadBlob(blob, `${safeFilename}.docx`);
}

/**
 * Exports an entire Conversation history into a comprehensive, beautifully structured Microsoft Word document (.docx).
 */
export async function exportConversationToDocx(conversation: Conversation) {
  const cleanTitle = conversation.title.replace(/[#*`_]/g, '').trim() || 'Conversation Transcript';
  const docChildren: Array<Paragraph | Table> = [];

  // 1. Document Header
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: cleanTitle.toUpperCase(),
          bold: true,
          font: 'Calibri',
          size: 34, // 17pt
          color: '003366',
        }),
      ],
      spacing: { before: 100, after: 100 },
    })
  );

  // Metadata Block
  const dateFormatted = new Date(conversation.createdAt || Date.now()).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Complete Conversation Transcript  |  Messages: ${conversation.messages.length}  |  Exported: ${dateFormatted}`,
          font: 'Calibri',
          size: 18,
          color: '555555',
          italics: true,
        }),
      ],
      spacing: { after: 200 },
    })
  );

  // Blue Accent Divider
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: '_________________________________________________________________________________',
          color: '003366',
          size: 16,
        }),
      ],
      spacing: { after: 300 },
    })
  );

  // 2. Loop through all messages in order
  conversation.messages.forEach((msg, idx) => {
    const isUser = msg.role === 'user';
    const messageNumber = idx + 1;
    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Section Header for Message
    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: isUser ? `PROMPT #${messageNumber}` : `RESPONSE #${messageNumber} (Qwen 3.8 27B)`,
            bold: true,
            font: 'Calibri',
            size: 22,
            color: isUser ? '0a84ff' : '003366',
          }),
          new TextRun({
            text: `  [${timeStr}]`,
            font: 'Calibri',
            size: 17,
            color: '888888',
          }),
        ],
        spacing: { before: 240, after: 120 },
      })
    );

    if (isUser) {
      // User message styled callout box
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: msg.content,
              font: 'Calibri',
              size: 21,
              color: '111827',
              bold: true,
            }),
          ],
          shading: {
            type: ShadingType.CLEAR,
            fill: 'f0f7ff', // Soft light blue tint
          },
          spacing: { before: 80, after: 200 },
        })
      );
    } else {
      // Assistant response parsed into full markdown
      const lines = msg.content.split('\n');
      appendMarkdownToDocChildren(lines, docChildren);

      // Web search sources if present
      if (msg.sources && msg.sources.length > 0) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: 'Web Grounding Sources:',
                bold: true,
                font: 'Calibri',
                size: 18,
                color: '666666',
              }),
            ],
            spacing: { before: 140, after: 60 },
          })
        );

        msg.sources.forEach((src) => {
          docChildren.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `• ${src.title}: `,
                  bold: true,
                  font: 'Calibri',
                  size: 17,
                  color: '444444',
                }),
                new TextRun({
                  text: src.url,
                  font: 'Calibri',
                  size: 17,
                  color: '0a84ff',
                  underline: {},
                }),
              ],
              spacing: { after: 40 },
            })
          );
        });
      }

      // Small subtle separator between dialogue turns
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: '- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -',
              color: 'd1d5db',
              size: 14,
            }),
          ],
          spacing: { before: 180, after: 180 },
        })
      );
    }
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = cleanTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  downloadBlob(blob, `${safeFilename}_full_chat.docx`);
}

function appendMarkdownToDocChildren(lines: string[], docChildren: Array<Paragraph | Table>) {
  let inCodeBlock = false;
  let codeBuffer: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Code blocks
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: codeBuffer.join('\n'),
                font: 'Consolas',
                size: 19,
                color: '1f2937',
              }),
            ],
            shading: {
              type: ShadingType.CLEAR,
              fill: 'f3f4f6',
            },
            spacing: { before: 120, after: 160 },
          })
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(rawLine);
      continue;
    }

    // Headings
    if (trimmed.startsWith('# ')) {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: trimmed.slice(2),
              bold: true,
              font: 'Calibri',
              size: 28,
              color: '003366',
            }),
          ],
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (trimmed.startsWith('## ')) {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: trimmed.slice(3),
              bold: true,
              font: 'Calibri',
              size: 24,
              color: '0f4c81',
            }),
          ],
          spacing: { before: 200, after: 100 },
        })
      );
    } else if (trimmed.startsWith('### ')) {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: trimmed.slice(4),
              bold: true,
              font: 'Calibri',
              size: 22,
              color: '333333',
            }),
          ],
          spacing: { before: 160, after: 80 },
        })
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: '• ', bold: true, color: '003366' }),
            ...parseInlineFormatting(trimmed.slice(2)),
          ],
          spacing: { after: 60 },
        })
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
      if (numMatch) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({ text: numMatch[1] + ' ', bold: true, color: '003366' }),
              ...parseInlineFormatting(numMatch[2]),
            ],
            spacing: { after: 60 },
          })
        );
      }
    } else if (trimmed === '') {
      docChildren.push(new Paragraph({ spacing: { after: 80 } }));
    } else {
      docChildren.push(
        new Paragraph({
          children: parseInlineFormatting(rawLine),
          spacing: { after: 120, line: 276 },
        })
      );
    }
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseInlineFormatting(text: string): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(\*\*.*?\*\*|`.*?`|[^*`]+)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const part = match[0];
    if (part.startsWith('**') && part.endsWith('**')) {
      runs.push(
        new TextRun({
          text: part.slice(2, -2),
          bold: true,
          font: 'Calibri',
          size: 22,
          color: '111827',
        })
      );
    } else if (part.startsWith('`') && part.endsWith('`')) {
      runs.push(
        new TextRun({
          text: part.slice(1, -1),
          font: 'Consolas',
          size: 20,
          color: '0369a1',
        })
      );
    } else {
      runs.push(
        new TextRun({
          text: part,
          font: 'Calibri',
          size: 22,
          color: '374151',
        })
      );
    }
  }

  return runs.length > 0 ? runs : [new TextRun({ text, font: 'Calibri', size: 22 })];
}
