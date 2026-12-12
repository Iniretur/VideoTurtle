import { describe, expect, it } from 'vitest';
import {
  splitSentencesRu,
  validateAndClampDescription,
} from '../../server/services/geminiService.js';

describe('AI Description Validator (<= 2 Russian sentences constraint)', () => {
  it('accepts concise 2-sentence Russian descriptions with decimals and abbreviations', () => {
    const text =
      'Ember Mug 2 — это умная керамическая кружка с подогревом, которая поддерживает точную температуру напитка от 50 до 62.5 °C до 1.5 часов и т.д. В отличие от обычных термокружек и USB-подставок, она оснащена встроенным аккумулятором и управляется со смартфона с точностью до 0.5 мм.';
    const res = validateAndClampDescription(text);
    expect(res.isValid).toBe(true);
    expect(res.sentenceCount).toBe(2);
    expect(res.text).toContain('62.5');
    expect(res.text).toContain('т.д.');
  });

  it('clamps 3 or more sentences strictly down to 2 sentences', () => {
    const verbose =
      'Это компактный карманный 3D-сканер для быстрого оцифровывания предметов. Главная фишка устройства — инфракрасная матрица с точностью 0.1 мм без маркеров. В отличие от громоздких студийных сканеров, он работает напрямую со смартфоном. Купить его можно уже сегодня со скидкой!';
    const sentences = splitSentencesRu(verbose);
    expect(sentences.length).toBe(4);

    const validated = validateAndClampDescription(verbose);
    expect(validated.isValid).toBe(false);
    expect(validated.sentenceCount).toBe(2);
    expect(validated.text).not.toContain('В отличие от громоздких');
    expect(validated.text).not.toContain('скидкой');
  });

  it('adds a trailing period if a 1-sentence output lacked final punctuation', () => {
    const validated = validateAndClampDescription(
      'Умное кольцо измеряет пульс и фазы сна точнее фитнес-браслетов без экрана'
    );
    expect(validated.isValid).toBe(true);
    expect(validated.sentenceCount).toBe(1);
    expect(validated.text.endsWith('.')).toBe(true);
  });
});
