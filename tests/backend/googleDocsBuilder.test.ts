import { describe, expect, it } from 'vitest';
import {
  buildGoogleDocAppendRequests,
  detectNextItemNumberFromDoc,
  MAX_DOC_IMAGE_WIDTH_PT,
  readImageDimensions,
} from '../../server/services/googleDocs.js';

describe('Google Docs Payload Builder & Exact Element Order', () => {
  it('constructs requests in exact order: Heading 3 -> Description -> Link (- ориг) -> Credit -> Subscribers -> Image (<= 450pt)', () => {
    const requests = buildGoogleDocAppendRequests(
      {
        itemTitle: '1) Умная кружка Ember Mug 2',
        description:
          'Керамическая кружка с активным подогревом поддерживает идеальную температуру кофе до 1.5 часов. В отличие от обычных термокружек, она позволяет задать точный градус со смартфона.',
        videoUrl: 'https://youtu.be/emberOfficial1?t=45',
        isOriginalSource: true,
        credit: '@ember / YouTube',
        subscribers: '125K подписчиков',
        imageUri: 'https://drive.google.com/uc?export=download&id=img123',
        imageWidthPt: 450,
        imageHeightPt: 253,
      },
      1
    );

    // 1. First request inserts the text block in exact sequence
    const insertReq = requests[0].insertText!;
    expect(insertReq).toBeDefined();
    expect(insertReq.location?.index).toBe(1);

    const lines = insertReq.text!.trim().split('\n');
    expect(lines[0]).toBe('1) Умная кружка Ember Mug 2');
    expect(lines[1]).toContain('Керамическая кружка с активным подогревом');
    expect(lines[2]).toBe('https://youtu.be/emberOfficial1?t=45 - ориг');
    expect(lines[3]).toBe('credit: @ember / YouTube');
    expect(lines[4]).toBe('125K подписчиков');

    // 2. Second request applies HEADING_3 strictly to line 0 ("1) Умная кружка Ember Mug 2\n")
    const headingStyleReq = requests[1].updateParagraphStyle!;
    expect(headingStyleReq.paragraphStyle?.namedStyleType).toBe('HEADING_3');
    const headingSlice = insertReq.text!.slice(
      headingStyleReq.range!.startIndex! - 1,
      headingStyleReq.range!.endIndex! - 1
    );
    expect(headingSlice).toBe('1) Умная кружка Ember Mug 2\n');

    // 2b. Heading 3 explicitly uses Helvetica Neue, 16pt, normal weight, no background fill
    const headingNormalWeightReq = requests[2].updateTextStyle!;
    expect(headingNormalWeightReq.textStyle?.weightedFontFamily?.fontFamily).toBe('Helvetica Neue');
    expect(headingNormalWeightReq.textStyle?.fontSize?.magnitude).toBe(16);
    expect(headingNormalWeightReq.textStyle?.bold).toBe(false);
    expect(headingNormalWeightReq.textStyle?.backgroundColor).toEqual({});

    // 3. Fourth request sets NORMAL_TEXT on description, link, credit, and subscribers
    const normalStyleReq = requests[3].updateParagraphStyle!;
    expect(normalStyleReq.paragraphStyle?.namedStyleType).toBe('NORMAL_TEXT');

    // 3b. Body lines (description, link, credit, subscribers) explicitly use Helvetica Neue 12pt
    const bodyFontReq = requests[4].updateTextStyle!;
    expect(bodyFontReq.textStyle?.weightedFontFamily?.fontFamily).toBe('Helvetica Neue');
    expect(bodyFontReq.textStyle?.fontSize?.magnitude).toBe(12);

    // 4. Ninth request hyperlinks ONLY the URL part, leaving " - ориг" unlinked
    const linkStyleReq = requests[8].updateTextStyle!;
    expect(linkStyleReq.textStyle?.link?.url).toBe(
      'https://youtu.be/emberOfficial1?t=45'
    );
    const linkedSlice = insertReq.text!.slice(
      linkStyleReq.range!.startIndex! - 1,
      linkStyleReq.range!.endIndex! - 1
    );
    expect(linkedSlice).toBe('https://youtu.be/emberOfficial1?t=45');

    // 5. Tenth request inserts the inline screenshot right after the subscribers line, max width 450pt
    const imageReq = requests[9].insertInlineImage!;
    expect(imageReq).toBeDefined();
    expect(imageReq.uri).toBe('https://drive.google.com/uc?export=download&id=img123');
    expect(imageReq.objectSize?.width?.magnitude).toBeLessThanOrEqual(
      MAX_DOC_IMAGE_WIDTH_PT
    );
    expect(imageReq.objectSize?.width?.magnitude).toBe(450);
    expect(imageReq.objectSize?.height?.magnitude).toBe(253);
    expect(imageReq.location?.index).toBe(normalStyleReq.range?.endIndex);
  });

  it('constructs consecutive Link -> Credit -> Subscribers blocks when multiple sources are provided', () => {
    const requests = buildGoogleDocAppendRequests(
      {
        itemTitle: '2) Умная кружка Ember',
        description: 'Кружка с подогревом.',
        videoUrl: 'https://youtu.be/first',
        isOriginalSource: true,
        credit: '@ember / YouTube',
        subscribers: '55K подписчиков',
        sources: [
          {
            videoUrl: 'https://youtu.be/first',
            isOriginalSource: true,
            credit: '@ember / YouTube',
            subscribers: '55K подписчиков',
          },
          {
            videoUrl: 'https://www.instagram.com/p/ember2/',
            isOriginalSource: true,
            credit: '@embertech / Instagram',
            subscribers: '120K подписчиков',
          },
        ],
      },
      1
    );

    const insertReq = requests[0].insertText!;
    const lines = insertReq.text!.trim().split('\n');
    expect(lines).toEqual([
      '2) Умная кружка Ember',
      'Кружка с подогревом.',
      'https://youtu.be/first - ориг',
      'credit: @ember / YouTube',
      '55K подписчиков',
      'https://www.instagram.com/p/ember2/ - ориг',
      'credit: @embertech / Instagram',
      '120K подписчиков',
    ]);

    const linkUrls = requests
      .map((r) => r.updateTextStyle?.textStyle?.link?.url)
      .filter(Boolean);
    expect(linkUrls).toEqual([
      'https://youtu.be/first',
      'https://www.instagram.com/p/ember2/',
    ]);
  });

  it('detects next auto-incremented item number from existing Google Doc paragraphs', () => {
    const next = detectNextItemNumberFromDoc({
      body: {
        content: [
          {
            paragraph: {
              elements: [{ textRun: { content: '1) Первый гаджет\n' } }],
            },
          },
          {
            paragraph: {
              elements: [{ textRun: { content: '3) Третий гаджет\n' } }],
            },
          },
        ],
      },
    });
    expect(next).toBe(4);
  });

  it('reads PNG dimensions from binary header bytes accurately', () => {
    // 1x1 PNG buffer
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    expect(readImageDimensions(png1x1)).toEqual({ width: 1, height: 1 });
  });
});
