import type { Quiz } from '@pk/core';
import type { Language } from '../i18n/index.ts';
import { quizWords } from '../i18n/quiz.ts';

/** What the page has to know about the question. */
export interface Asked {
  readonly question: number;
  readonly places: readonly number[];
  readonly chosen: number | null;
  readonly open: boolean;
}

/** The question now. Without a change it is the same object, so that nothing is drawn again. */
export function asked({ question, state }: Quiz, before: Asked | null): Asked {
  const { places, chosen, phase } = state;
  const open = phase === 'ask';
  const same = before?.question === question && before.open === open && before.chosen === chosen;
  return same ? before : { question, places, chosen, open };
}

interface Props {
  readonly language: Language;
  readonly asked: Asked;
  readonly onAnswer: (place: number) => void;
}

/** A question with its four answers. */
export function QuizPanel({
  language,
  asked: { question, places, chosen, open },
  onAnswer,
}: Props) {
  const [ask, ...answers] = quizWords(language, question);
  const mark = (place: number, answer: number): string => {
    if (open) return '';
    if (answer === 0) return 'right';
    return place === chosen ? 'wrong' : 'faint';
  };
  return (
    <section class="quiz" data-question={question}>
      <p>{ask}</p>
      <div>
        {places.map((answer, place) => (
          <button
            key={place}
            type="button"
            class={mark(place, answer)}
            data-answer-place={place}
            data-right={answer === 0}
            disabled={!open}
            onClick={() => onAnswer(place)}
          >
            {answers[answer]}
          </button>
        ))}
      </div>
    </section>
  );
}
